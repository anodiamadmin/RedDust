"""Fixed HTTPS service-to-service authorization; gateway never sees DB keys."""
import os
from dataclasses import dataclass
from uuid import UUID
from urllib.parse import urlsplit
 
import httpx
from dotenv import load_dotenv
from pathlib import Path
 
# load_dotenv(Path(__file__).resolve().parents[2] / ".env", override=False)
load_dotenv(Path(__file__).resolve().parents[1] / ".env", override=False)
 
 
@dataclass(frozen=True)
class DecisionError(Exception):
    status_code: int
    code: str
 
 
def _settings() -> tuple[str, str]:
    base = os.getenv("RD_AUTH_INTERNAL_BASE", "").rstrip("/")
    key = os.getenv("RD_GATEWAY_SERVICE_KEY", "")
    parsed = urlsplit(base)
    if (parsed.scheme != "https" or not parsed.hostname
            or parsed.username or parsed.password or parsed.path
            or parsed.query or parsed.fragment or len(key) < 43
            or parsed.hostname in {"localhost", "127.0.0.1"}):
        raise DecisionError(503, "AUTH_UNAVAILABLE")
    return base, key
 
 
async def authorize_offer(access_token: str, call_id: UUID) -> None:
    base, key = _settings()
    try:
        async with httpx.AsyncClient(timeout=2.0, follow_redirects=False) as http:
            res = await http.post(
                f"{base}/internal/v1/gateway/offers/authorize",
                json={"call_id": str(call_id)},
                headers={
                    "Authorization": f"Bearer {access_token}",
                    "X-RedDust-Gateway-Key": key,
                },
            )
    except httpx.RequestError as exc:
        raise DecisionError(503, "AUTH_UNAVAILABLE") from exc
    if res.status_code == 200:
        try:
            body = res.json()
            if body["call_id"] == str(call_id):
                return
        except (ValueError, KeyError, TypeError):
            pass
        raise DecisionError(503, "AUTH_UNAVAILABLE")
    if res.status_code == 401:
        # Also covers a bad service key; investigate safely on the server.
        raise DecisionError(401, "INVALID_ACCESS_TOKEN")
    if res.status_code in (403, 404, 409):
        raise DecisionError(404, "CALL_NOT_FOUND")
    raise DecisionError(503, "AUTH_UNAVAILABLE")
 
 
async def call_is_active(call_id: UUID) -> bool:
    base, key = _settings()
    try:
        async with httpx.AsyncClient(timeout=2.0, follow_redirects=False) as http:
            res = await http.get(
                f"{base}/internal/v1/gateway/calls/{call_id}/state",
                headers={"X-RedDust-Gateway-Key": key},
            )
    except httpx.RequestError as exc:
        raise DecisionError(503, "AUTH_UNAVAILABLE") from exc
    if res.status_code != 200:
        raise DecisionError(503, "AUTH_UNAVAILABLE")
    try:
        state = res.json()["active"]
        if type(state) is bool:
            return state
    except (ValueError, KeyError, TypeError):
        pass
    raise DecisionError(503, "AUTH_UNAVAILABLE")
 
 
async def complete_call(call_id: UUID, reason: str) -> None:
    base, key = _settings()
    try:
        async with httpx.AsyncClient(timeout=2.0, follow_redirects=False) as http:
            res = await http.post(
                f"{base}/internal/v1/gateway/calls/{call_id}/complete",
                json={"reason": reason},
                headers={"X-RedDust-Gateway-Key": key},
            )
    except httpx.RequestError as exc:
        raise DecisionError(503, "AUTH_UNAVAILABLE") from exc
    if res.status_code != 204:
        raise DecisionError(503, "AUTH_UNAVAILABLE")
