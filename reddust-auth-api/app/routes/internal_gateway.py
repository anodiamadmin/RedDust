"""Private Gateway decisions. Accessible only behind the approved HTTPS network.
 
The user JWT is verified against live Postgres session/account/device state
by get_current_principal. A separate high-entropy gateway service key is
required for every route. Never expose these routes through a public proxy.
"""
import os
import secrets
from datetime import datetime, timedelta, timezone
from pathlib import Path
from uuid import UUID
 
from dotenv import load_dotenv
from fastapi import APIRouter, Depends, Header, Response, status
from pydantic import BaseModel, ConfigDict
from sqlalchemy import select, update
 
from app.dependencies.auth import Principal, fail, get_current_principal
from app.models import app_users, auth_sessions, call_sessions, client_devices
from app.runtime import get_engine
from app.schemas.contracts import CanonicalUUID
 
load_dotenv(Path(__file__).resolve().parents[2] / ".env.local", override=False)
router = APIRouter(prefix="/internal/v1/gateway", tags=["internal-gateway"])
MAX_CALL_AGE = timedelta(minutes=20)  # Local proof-of-concept limit; review with owner.
 
 
class StrictModel(BaseModel):
    model_config = ConfigDict(extra="forbid")
 
 
class ReserveRequest(StrictModel):
    call_id: CanonicalUUID
 
 
class ReserveResponse(StrictModel):
    call_id: CanonicalUUID
    user_id: CanonicalUUID
    auth_session_id: CanonicalUUID
    expires_at: datetime
 
 
class CallStateResponse(StrictModel):
    active: bool
 
 
class CompleteRequest(StrictModel):
    reason: str  # Server-only: value validated below, never from a phone.
 
 
def require_gateway_key(
    gateway_key: str | None = Header(default=None, alias="X-RedDust-Gateway-Key"),
) -> None:
    expected = os.getenv("RD_GATEWAY_SERVICE_KEY", "")
    if len(expected) < 43:
        raise fail(503, "AUTH_UNAVAILABLE", "Gateway trust not configured")
    if not gateway_key or not secrets.compare_digest(gateway_key, expected):
        raise fail(401, "INVALID_GATEWAY_IDENTITY", "Gateway identity required")
 
 
@router.post("/offers/authorize", response_model=ReserveResponse)
def authorize_offer(
    payload: ReserveRequest,
    _service: None = Depends(require_gateway_key),
    principal: Principal = Depends(get_current_principal),
) -> ReserveResponse:
    """Atomically change 'starting' to 'active' before any gateway peer exists.
 
    The WHERE clause binds both verified identities and call age. PostgreSQL
    serializes contenders, so only one gateway worker can win this update.
    """
    now = datetime.now(timezone.utc)
    with get_engine().begin() as conn:
        row = conn.execute(
            update(call_sessions).where(
                call_sessions.c.id == payload.call_id,
                call_sessions.c.user_id == principal.user_id,
                call_sessions.c.auth_session_id == principal.auth_session_id,
                call_sessions.c.status == "starting",
                call_sessions.c.started_at > now - MAX_CALL_AGE,
            ).values(status="active").returning(
                call_sessions.c.id,
                call_sessions.c.user_id,
                call_sessions.c.auth_session_id,
                call_sessions.c.started_at,
            )
        ).mappings().one_or_none()
        if row is None:
            # Do not reveal whether a different user/session owns the UUID.
            raise fail(404, "CALL_NOT_FOUND", "Call not found or unavailable")
    return ReserveResponse(
        call_id=row["id"], user_id=row["user_id"],
        auth_session_id=row["auth_session_id"],
        expires_at=row["started_at"] + MAX_CALL_AGE,
    )
 
 
@router.get("/calls/{call_id}/state", response_model=CallStateResponse)
def call_state(
    call_id: UUID,
    _service: None = Depends(require_gateway_key),
) -> CallStateResponse:
    """Bounded recheck of end, expiry, logout, disabled user/device."""
    now = datetime.now(timezone.utc)
    with get_engine().connect() as conn:
        row = conn.execute(
            select(
                call_sessions.c.status.label("call_status"),
                call_sessions.c.ended_at,
                call_sessions.c.started_at,
                auth_sessions.c.expires_at.label("session_expires_at"),
                auth_sessions.c.revoked_at.label("session_revoked_at"),
                auth_sessions.c.device_id,
                app_users.c.status.label("user_status"),
                client_devices.c.id.label("joined_device_id"),
                client_devices.c.revoked_at.label("device_revoked_at"),
            )
            .select_from(
                call_sessions.join(
                    auth_sessions,
                    (call_sessions.c.auth_session_id == auth_sessions.c.id)
                    & (call_sessions.c.user_id == auth_sessions.c.user_id),
                ).join(
                    app_users, call_sessions.c.user_id == app_users.c.id,
                ).outerjoin(
                    client_devices,
                    (auth_sessions.c.device_id == client_devices.c.id)
                    & (auth_sessions.c.user_id == client_devices.c.user_id),
                )
            )
            .where(call_sessions.c.id == call_id)
        ).mappings().one_or_none()
    if row is None:
        return CallStateResponse(active=False)
    device_ok = row["device_id"] is None or (
        row["joined_device_id"] is not None
        and row["device_revoked_at"] is None
    )
    return CallStateResponse(active=(
        row["call_status"] == "active"
        and row["ended_at"] is None
        and row["started_at"] + MAX_CALL_AGE > now
        and row["session_revoked_at"] is None
        and row["session_expires_at"] > now
        and row["user_status"] == "active"
        and device_ok
    ))
 
 
@router.post("/calls/{call_id}/complete", status_code=204)
def complete_call(
    call_id: UUID,
    payload: CompleteRequest,
    _service: None = Depends(require_gateway_key),
) -> Response:
    allowed = {
        "user_hangup", "completed", "connection_lost",
        "negotiation_failed", "authorization_lost", "shutdown", "error",
    }
    if payload.reason not in allowed:
        raise fail(422, "INVALID_CALL_REASON", "Invalid completion reason")
    failed = payload.reason in {"negotiation_failed", "error"}
    with get_engine().begin() as conn:
        conn.execute(
            update(call_sessions).where(
                call_sessions.c.id == call_id,
                call_sessions.c.status == "active",
            ).values(
                status="failed" if failed else "ended",
                ended_at=datetime.now(timezone.utc),
                end_reason=payload.reason,
            )
        )
    return Response(status_code=status.HTTP_204_NO_CONTENT)
