"""ASGI ingress cap for the POST /offer JSON request (separate from SDP cap).
 
Reject over-limit bodies before FastAPI/Pydantic or any peer constructor runs.
The HTTPS reverse proxy must enforce the same/equivalent limit as well.
"""
 
 
class OfferBodyLimit:
    MAX_BYTES = 150000
 
    def __init__(self, app):
        self.app = app
 
    async def __call__(self, scope, receive, send):
        if (scope["type"] != "http" or scope.get("path") != "/offer"
                or scope.get("method") != "POST"):
            return await self.app(scope, receive, send)
        chunks = bytearray()
        while True:
            message = await receive()
            if message["type"] == "http.disconnect":
                return
            if message["type"] != "http.request":
                continue
            chunks.extend(message.get("body", b""))
            if len(chunks) > self.MAX_BYTES:
                await send({"type": "http.response.start", "status": 413,
                            "headers": [(b"content-type", b"application/json")]})
                await send({"type": "http.response.body",
                            "body": b'{"detail":{"code":"REQUEST_TOO_LARGE"}}'})
                return
            if not message.get("more_body", False):
                break
        once = False
 
        async def replay():
            nonlocal once
            if not once:
                once = True
                return {"type": "http.request", "body": bytes(chunks),
                        "more_body": False}
            return await receive()
 
        return await self.app(scope, replay, send)
