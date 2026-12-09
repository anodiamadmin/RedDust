// Step 19D.13A - call lifecycle uses the existing RedDust access JWT.
// Never use a Google ID token, refresh token or browser storage here.
import { AUTH_BASE } from "@/config/endpoints";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
export type EndReason =
  | "user_hangup"
  | "completed"
  | "connection_lost"
  | "error";
export type CallRecord = {
  id: string;
  status: string;
  started_at: string;
  ended_at: string | null;
  end_reason: string | null;
};

async function post(
  path: string,
  accessToken: string,
  body: object,
  signal?: AbortSignal,
): Promise<Response> {
  if (!accessToken || /\s/.test(accessToken) || accessToken.length > 16384)
    throw new Error("INVALID_LOCAL_ACCESS_TOKEN");
  const url = `${AUTH_BASE}${path}`;
  const response = await fetch(url, {
    method: "POST",
    redirect: "error",
    signal,
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
      Authorization: `Bearer ${accessToken}`,
    },
    body: JSON.stringify(body),
  });
  if (
    response.redirected ||
    (response.url && response.url !== url) ||
    (response.status >= 300 && response.status < 400)
  )
    throw new Error("CALL_REDIRECT_REJECTED");
  return response;
}

export async function createCall(
  accessToken: string,
  signal?: AbortSignal,
): Promise<CallRecord> {
  // A timed-out POST has an ambiguous result: never automatically retry.
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15000);
  const abort = () => controller.abort();
  signal?.addEventListener("abort", abort, { once: true });
  if (signal?.aborted) controller.abort();
  let response: Response;
  try {
    response = await post("/v1/calls", accessToken, {}, controller.signal);
  } finally {
    clearTimeout(timeout);
    signal?.removeEventListener("abort", abort);
  }
  if (response.status !== 201)
    throw new Error(`CALL_CREATE_HTTP_${response.status}`);
  const data: unknown = await response.json();
  if (!data || typeof data !== "object") throw new Error("INVALID_CALL_RECORD");
  const row = data as Partial<CallRecord>;
  if (
    typeof row.id !== "string" ||
    !UUID.test(row.id) ||
    row.status !== "starting" ||
    typeof row.started_at !== "string" ||
    row.ended_at !== null ||
    row.end_reason !== null
  )
    throw new Error("INVALID_CALL_RECORD");
  return row as CallRecord;
}

export async function endCall(
  accessToken: string,
  callId: string,
  reason: EndReason = "user_hangup",
): Promise<void> {
  if (!UUID.test(callId)) throw new Error("INVALID_CALL_ID");
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 5000);
  try {
    const response = await post(
      `/v1/calls/${callId}/end`,
      accessToken,
      { reason },
      controller.signal,
    );
    if (response.status !== 200)
      throw new Error(`CALL_END_HTTP_${response.status}`);
  } finally {
    clearTimeout(timeout);
  }
}
