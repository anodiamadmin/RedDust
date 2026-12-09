"""Gateway boundary tests: no peer may exist before backend authorizes it."""
from uuid import uuid4
 
import httpx
import pytest
 
from app import main
from app.trust import DecisionError
 
CALL_ID = str(uuid4())
BODY = {"call_id": CALL_ID, "type": "offer", "sdp": "v=0\r\n"}
 
 
class FakePC:
    created = 0
    instances = []
    fail_remote = False
 
    def __init__(self, *args, **kwargs):
        type(self).created += 1
        type(self).instances.append(self)
        self.closed = False
        self.localDescription = None
        self.connectionState = "new"
        self.callbacks = {}
 
    def on(self, kind):
        def register(fn):
            self.callbacks[kind] = fn
            return fn
        return register
 
    async def setRemoteDescription(self, desc):
        if self.fail_remote:
            raise RuntimeError("forced negotiation failure")
 
    async def createAnswer(self):
        return type("Desc", (), {"type": "answer", "sdp": "v=0\r\n"})()
 
    async def setLocalDescription(self, desc):
        self.localDescription = desc
 
    async def close(self):
        self.closed = True
 
 
@pytest.fixture(autouse=True)
def clean_gateway(monkeypatch):
    FakePC.created = 0
    FakePC.instances = []
    FakePC.fail_remote = False
    main.peers.clear()
    monkeypatch.setattr(main, "RTCPeerConnection", FakePC)
    completed = []
 
    async def complete(call_id, reason):
        completed.append((str(call_id), reason))
    monkeypatch.setattr(main, "complete_call", complete)
    yield completed
    for entry in list(main.peers.values()):
        if entry.monitor:
            entry.monitor.cancel()
    main.peers.clear()
 
 
@pytest.mark.asyncio
async def test_missing_bearer_never_constructs():
    async with httpx.AsyncClient(
        transport=httpx.ASGITransport(app=main.app), base_url="http://test"
    ) as client:
        response = await client.post("/offer", json=BODY)
    assert response.status_code == 401
    assert FakePC.created == 0
 
 
@pytest.mark.asyncio
@pytest.mark.parametrize("status", [401, 404, 503])
async def test_rejected_or_unavailable_never_constructs(monkeypatch, status):
    async def reject(_token, _call_id):
        raise DecisionError(status, "AUTH_UNAVAILABLE" if status == 503 else "DENIED")
    monkeypatch.setattr(main, "authorize_offer", reject)
    async with httpx.AsyncClient(
        transport=httpx.ASGITransport(app=main.app), base_url="http://test"
    ) as client:
        response = await client.post(
            "/offer", json=BODY, headers={"Authorization": "Bearer invalid-test"}
        )
    assert response.status_code == status
    assert FakePC.created == 0
 
 
@pytest.mark.asyncio
@pytest.mark.parametrize("bad_body", [
    {"call_id": "NOT-UUID", "type": "offer", "sdp": "v=0"},
    {"call_id": CALL_ID.upper(), "type": "offer", "sdp": "v=0"},
    {"call_id": CALL_ID, "type": "answer", "sdp": "v=0"},
    {"call_id": CALL_ID, "type": "offer", "sdp": "  "},
])
async def test_bad_offer_never_constructs(monkeypatch, bad_body):
    async def authorized(_token, _id):
        raise AssertionError("Validation must reject before authorization")
    monkeypatch.setattr(main, "authorize_offer", authorized)
    async with httpx.AsyncClient(
        transport=httpx.ASGITransport(app=main.app), base_url="http://test"
    ) as client:
        response = await client.post(
            "/offer", json=bad_body,
            headers={"Authorization": "Bearer x"},
        )
    assert response.status_code == 422
    assert FakePC.created == 0
 
 
@pytest.mark.asyncio
async def test_success_creates_exactly_one_peer(monkeypatch):
    async def authorized(_token, _id):
        return None
    async def state(_id):
        return True
    monkeypatch.setattr(main, "authorize_offer", authorized)
    monkeypatch.setattr(main, "call_is_active", state)
    async with httpx.AsyncClient(
        transport=httpx.ASGITransport(app=main.app), base_url="http://test"
    ) as client:
        response = await client.post(
            "/offer", json=BODY, headers={"Authorization": "Bearer x"}
        )
    assert response.status_code == 200
    assert response.json()["call_id"] == CALL_ID
    assert response.json()["type"] == "answer"
    assert FakePC.created == 1
 
 
@pytest.mark.asyncio
async def test_failed_negotiation_closes_and_releases(monkeypatch, clean_gateway):
    async def authorized(_token, _id):
        return None
    monkeypatch.setattr(main, "authorize_offer", authorized)
    FakePC.fail_remote = True
    async with httpx.AsyncClient(
        transport=httpx.ASGITransport(app=main.app), base_url="http://test"
    ) as client:
        response = await client.post(
            "/offer", json=BODY, headers={"Authorization": "Bearer x"}
        )
    assert response.status_code == 502
    assert FakePC.created == 1
    assert FakePC.instances[0].closed
    assert not main.peers
    assert clean_gateway == [(CALL_ID, "negotiation_failed")]
