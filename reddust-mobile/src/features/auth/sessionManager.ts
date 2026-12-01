import {
    type RedDustUser,
    type RefreshResponse,
    type SessionResponse,
    getCurrentUser,
    refreshSession,
} from "./authApi";
import {
    deleteRefreshToken,
    readRefreshToken,
    writeRefreshToken,
} from "./tokenVault";

export type ActiveSession = {
  accessToken: string;
  expiresAt: number; // memory only; no persisted access token
  user: RedDustUser;
};

let queue: Promise<void> = Promise.resolve();
function serialize<T>(work: () => Promise<T>): Promise<T> {
  const result = queue.then(work, work);
  queue = result.then(
    () => undefined,
    () => undefined,
  );
  return result;
}
function active(tokens: RefreshResponse, user: RedDustUser): ActiveSession {
  return {
    accessToken: tokens.access_token,
    expiresAt: Date.now() + tokens.expires_in * 1000,
    user,
  };
}
async function rotateStored(): Promise<ActiveSession | null> {
  const oldToken = await readRefreshToken();
  if (!oldToken) return null;
  try {
    const rotated = await refreshSession(oldToken);
    await writeRefreshToken(rotated.refresh_token); // replace old, do not append
    const verified = await getCurrentUser(rotated.access_token);
    return active(rotated, verified.user);
  } catch {
    // Ambiguous timeout: fail closed and require a fresh Google login.
    await deleteRefreshToken();
    throw new Error("REFRESH_OR_ME_FAILED");
  }
}
let restoreInFlight: Promise<ActiveSession | null> | null = null;
export function restoreStoredSession(): Promise<ActiveSession | null> {
  if (!restoreInFlight) {
    const promise = serialize(rotateStored);
    restoreInFlight = promise.finally(() => {
      restoreInFlight = null;
    });
  }
  return restoreInFlight;
}
export async function renewStoredSession(): Promise<ActiveSession> {
  const session = await serialize(rotateStored);
  if (!session) throw new Error("NO_REFRESH_CREDENTIAL");
  return session;
}
export function commitGoogleSession(
  login: SessionResponse,
): Promise<ActiveSession> {
  return serialize(async () => {
    await writeRefreshToken(login.refresh_token);
    return active(login, login.user); // Backend-verified login user
  });
}
export function eraseStoredSession(): Promise<void> {
  return serialize(deleteRefreshToken);
}
