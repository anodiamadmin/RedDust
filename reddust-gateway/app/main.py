"""RedDust Step 19D.13A: AUTHORIZE FIRST, then allocate aiortc media."""
import asyncio
import logging
from contextlib import asynccontextmanager
from dataclasses import dataclass, field
from typing import Literal
from uuid import UUID
 
from aiortc import RTCConfiguration, RTCPeerConnection, RTCSessionDescription
from fastapi import Depends, FastAPI, HTTPException
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from pydantic import BaseModel, BeforeValidator, ConfigDict, Field, field_validator
from typing import Annotated
 
from app.echo import EchoAudioTrack
from app.body_limit import OfferBodyLimit
from app.trust import DecisionError, authorize_offer, call_is_active, complete_call
 
log = logging.getLogger("reddust.gateway")
POLL_SECONDS = 3  # Includes up to 2 s timeout; target <5 s teardown after next check.
MAX_ACTIVE_PEERS = 32  # Per worker: tune/test capacity before production.
http_bearer = HTTPBearer(auto_error=False)
 
 
def _canonical_uuid(value: object) -> object:
    if isinstance(value, str):
        try:
            if str(UUID(value)) != value:
                raise ValueError("Noncanonical UUID")
        except (TypeError, ValueError) as exc:
            raise ValueError("Expected canonical lowercase hyphenated UUID") from exc
    return value
 
 
CanonicalUUID = Annotated[UUID, BeforeValidator(_canonical_uuid)]
 
 
class Offer(BaseModel):
    model_config = ConfigDict(extra="forbid")
    call_id: CanonicalUUID
    type: Literal["offer"]
    sdp: str = Field(min_length=1, max_length=131072, repr=False)
 
    @field_validator("sdp")
    @classmethod
    def bounded_sdp(cls, value: str) -> str:
        if not value.strip() or len(value.encode("utf-8")) > 131072:
            raise ValueError("SDP must be nonblank and <= 131072 UTF-8 bytes")
        return value
 
 
class Answer(BaseModel):
    call_id: CanonicalUUID
    type: Literal["answer"]
    sdp: str
 
 
@dataclass
class ActiveCall:
    call_id: UUID
    pc: RTCPeerConnection
    owned_tracks: list = field(default_factory=list)
    monitor: asyncio.Task | None = None
 
 
peers: dict[UUID, ActiveCall] = {}
 
 
async def cleanup(entry: ActiveCall, reason: str) -> None:
    """Idempotent for an entry: detach, stop tracks, close peer, reconcile DB."""
    if peers.get(entry.call_id) is not entry:
        return
    del peers[entry.call_id]  # Detach before callbacks can re-enter cleanup.
    task = entry.monitor
    if task and task is not asyncio.current_task():
        task.cancel()
    for track in entry.owned_tracks:
        try:
            track.stop()
            # The greeting MediaPlayer owns a separate source track.
            if getattr(track, "prompt_track", None) is not None:
                track.prompt_track.stop()
        except Exception:
            log.warning("Failed to stop an owned audio track")
    try:
        await entry.pc.close()
    except Exception:
        log.warning("Peer close failed")
    try:
        await complete_call(entry.call_id, reason)
    except DecisionError:
        # The DB's active state cannot authorize a second negotiation.
        # Reconciliation is required when the backend becomes available.
        log.error("Call completion unavailable for call_id=%s", entry.call_id)
 
 
async def monitor_authorization(entry: ActiveCall) -> None:
    try:
        while peers.get(entry.call_id) is entry:
            await asyncio.sleep(POLL_SECONDS)
            try:
                permitted = await call_is_active(entry.call_id)
            except DecisionError:
                permitted = False  # Fail closed on check failure/outage.
            if not permitted:
                await cleanup(entry, "authorization_lost")
                return
    except asyncio.CancelledError:
        return
 
 
@asynccontextmanager
async def lifespan(_app: FastAPI):
    yield
    for entry in list(peers.values()):
        await cleanup(entry, "shutdown")
 
 
app = FastAPI(lifespan=lifespan)
app.add_middleware(OfferBodyLimit)
 
 
async def require_access_token(
    credentials: HTTPAuthorizationCredentials | None = Depends(http_bearer),
) -> str:
    if (credentials is None or credentials.scheme.lower() != "bearer"
            or not credentials.credentials or any(c.isspace() for c in credentials.credentials)
            or len(credentials.credentials) > 16384):
        raise HTTPException(status_code=401, detail={"code": "INVALID_ACCESS_TOKEN"},
                            headers={"WWW-Authenticate": "Bearer"})
    return credentials.credentials
 
 
@app.get("/")
async def root():
    return {"status": "RedDust Gateway running NOW"}
 
 
@app.get("/healthz")
async def healthz():
    return {"status": "all-ok", "service": "reddust-gateway-here"}
 
 
@app.post("/offer", response_model=Answer)
async def offer(request: Offer, token: str = Depends(require_access_token)) -> Answer:
    # No RTCPeerConnection, EchoAudioTrack or registry entry above this point.
    try:
        await authorize_offer(token, request.call_id)
    except DecisionError as exc:
        raise HTTPException(exc.status_code, detail={"code": exc.code}) from exc
 
    entry: ActiveCall | None = None
    try:
        if len(peers) >= MAX_ACTIVE_PEERS:
            raise RuntimeError("Peer capacity exhausted")
        pc = RTCPeerConnection(configuration=RTCConfiguration(iceServers=[]))
        entry = ActiveCall(call_id=request.call_id, pc=pc)
        peers[request.call_id] = entry
 
        @pc.on("track")
        def on_track(track):
            if track.kind == "audio":
                output = EchoAudioTrack(track)
                entry.owned_tracks.append(output)
                pc.addTrack(output)
 
        @pc.on("connectionstatechange")
        async def on_connection_state_change():
            if pc.connectionState in ("failed", "closed"):
                await cleanup(entry, "connection_lost")
 
        await pc.setRemoteDescription(
            RTCSessionDescription(sdp=request.sdp, type=request.type)
        )
        answer = await pc.createAnswer()
        await pc.setLocalDescription(answer)
        if pc.localDescription is None or pc.localDescription.type != "answer":
            raise RuntimeError("No valid gateway answer")
        entry.monitor = asyncio.create_task(monitor_authorization(entry))
        return Answer(
            call_id=request.call_id,
            sdp=pc.localDescription.sdp,
            type=pc.localDescription.type,
        )
    except asyncio.CancelledError:
        if entry is not None:
            await asyncio.shield(cleanup(entry, "negotiation_failed"))
        else:
            try:
                await asyncio.shield(complete_call(request.call_id, "negotiation_failed"))
            except DecisionError:
                log.error("Call release unavailable after cancelled offer")
        raise
    except Exception:
        if entry is not None:
            await cleanup(entry, "negotiation_failed")
        else:
            try:
                await complete_call(request.call_id, "negotiation_failed")
            except DecisionError:
                log.error("Call release unavailable after negotiation error")
        raise HTTPException(502, detail={"code": "NEGOTIATION_FAILED"}) from None
