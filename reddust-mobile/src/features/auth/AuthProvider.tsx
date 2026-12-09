import { GoogleSignin } from "@react-native-google-signin/google-signin";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type PropsWithChildren,
} from "react";
import { AppState } from "react-native";
import { logoutSession, type RedDustUser } from "./authApi";
import { performGoogleLogin } from "./googleLogin";
import {
  commitGoogleSession,
  eraseStoredSession,
  renewStoredSession,
  restoreStoredSession,
  type ActiveSession,
} from "./sessionManager";

type Phase = "bootstrapping" | "signedOut" | "signedIn";
type View = {
  phase: Phase;
  user: RedDustUser | null;
  expiresAt: number | null;
};
type ContextValue = View & {
  warning: string | null;
  signIn: () => Promise<"success" | "cancelled">;
  signOut: () => Promise<void>;
  // STEP 19D.13A.3 J — EDIT 1 OF 3: expose a typed, asynchronous accessor.
  // Callers request the current RedDust access token only when needed;
  // the token itself is not added to the public context view or React state.
  getAccessToken: () => Promise<string>;
};
const signedOut: View = { phase: "signedOut", user: null, expiresAt: null };
const AuthContext = createContext<ContextValue | null>(null);

export function AuthProvider({ children }: PropsWithChildren) {
  const [view, setView] = useState<View>({
    phase: "bootstrapping",
    user: null,
    expiresAt: null,
  });
  const [warning, setWarning] = useState<string | null>(null);
  const current = useRef<ActiveSession | null>(null);
  const epoch = useRef(0); // ignores late refresh after sign-out
  const signInPending = useRef<Promise<"success" | "cancelled"> | null>(null);
  const renewPending = useRef<Promise<void> | null>(null);
  const signOutPending = useRef<Promise<void> | null>(null);

  useEffect(() => {
    let alive = true;
    void (async () => {
      try {
        const session = await restoreStoredSession();
        if (!alive) return;
        current.current = session;
        setView(
          session
            ? {
                phase: "signedIn",
                user: session.user,
                expiresAt: session.expiresAt,
              }
            : signedOut,
        );
      } catch {
        if (alive) {
          current.current = null;
          setView(signedOut);
          setWarning("Session restore failed. Sign in again.");
        }
      }
    })();
    return () => {
      alive = false;
    };
  }, []);

  const signIn = useCallback(async (): Promise<"success" | "cancelled"> => {
    if (signOutPending.current) throw new Error("LOGOUT_PENDING");
    if (signInPending.current) return signInPending.current;
    const request = (async (): Promise<"success" | "cancelled"> => {
      try {
        const login = await performGoogleLogin();
        if (!login) return "cancelled";
        const session = await commitGoogleSession(login);
        current.current = session;
        setWarning(null);
        setView({
          phase: "signedIn",
          user: session.user,
          expiresAt: session.expiresAt,
        });
        return "success";
      } catch (error) {
        current.current = null;
        setView(signedOut);
        try {
          await eraseStoredSession();
        } catch {
          throw new Error("LOCAL_SESSION_CLEAR_FAILED");
        }
        throw error;
      }
    })();
    signInPending.current = request;
    try {
      return await request;
    } finally {
      signInPending.current = null;
    }
  }, []);

  const renew = useCallback(async (): Promise<void> => {
    if (renewPending.current) return renewPending.current;
    const startedAt = epoch.current;
    const task = (async () => {
      try {
        const next = await renewStoredSession();
        if (startedAt !== epoch.current) return;
        current.current = next;
        setView({
          phase: "signedIn",
          user: next.user,
          expiresAt: next.expiresAt,
        });
      } catch {
        if (startedAt !== epoch.current) return;
        epoch.current += 1;
        current.current = null;
        setView(signedOut);
        try {
          await eraseStoredSession();
        } catch {
          /* stay locked */
        }
      }
    })();
    renewPending.current = task;
    try {
      await task;
    } finally {
      renewPending.current = null;
    }
  }, []);

  // STEP 19D.13A.3 J — EDIT 2 OF 3: memory-only access-token accessor.
  const getAccessToken = useCallback(async (): Promise<string> => {
    // Reject requests if logout is in progress or no session is available.
    if (signOutPending.current || !current.current)
      throw new Error("NOT_SIGNED_IN");

    // Reuse the existing refresh flow if the token expires within 60 seconds.
    // renew() already deduplicates concurrent refresh requests.
    if (current.current.expiresAt <= Date.now() + 60000) await renew();

    // Read the current session again after the await: refresh or logout may
    // have changed it. Never return a missing or expired access token.
    const session = current.current;
    if (!session || session.expiresAt <= Date.now())
      throw new Error("ACCESS_TOKEN_UNAVAILABLE");

    // Return the in-memory RedDust access token, not a Google ID token or
    // refresh token. Callers must not log or persist the returned credential.
    return session.accessToken;
  }, [renew]);

  const signOut = useCallback(async (): Promise<void> => {
    if (signOutPending.current) return signOutPending.current;
    epoch.current += 1;
    const token = current.current?.accessToken;
    current.current = null;
    setView(signedOut); // protected routes immediately become unavailable
    setWarning(null);
    const task = (async () => {
      let vaultError = false;
      try {
        await eraseStoredSession();
      } catch {
        vaultError = true;
      }
      if (token) {
        try {
          await logoutSession(token);
        } catch {
          setWarning("Signed out locally; server revocation unconfirmed.");
        }
      }
      try {
        await GoogleSignin.signOut();
      } catch {
        /* best effort */
      }
      if (vaultError) {
        setWarning(
          "Local session storage could not be cleared. Contact support.",
        );
        throw new Error("LOCAL_SESSION_CLEAR_FAILED");
      }
    })();
    signOutPending.current = task;
    try {
      await task;
    } finally {
      signOutPending.current = null;
    }
  }, []);

  useEffect(() => {
    if (view.phase !== "signedIn" || view.expiresAt === null) return;
    const remaining = view.expiresAt - Date.now();
    const timeout = setTimeout(
      () => {
        void renew();
      },
      Math.max(1000, Math.floor(remaining * 0.8)),
    );
    const sub = AppState.addEventListener("change", (next) => {
      if (
        next === "active" &&
        Date.now() >= (current.current?.expiresAt ?? 0) - 60000
      ) {
        void renew();
      }
    });
    return () => {
      clearTimeout(timeout);
      sub.remove();
    };
  }, [view.phase, view.expiresAt, renew]);

  return (
    // STEP 19D.13A.3 J — EDIT 3 OF 3: publish the accessor via useAuth().
    <AuthContext.Provider
      value={{ ...view, warning, signIn, signOut, getAccessToken }}
    >
      {children}
    </AuthContext.Provider>
  );
}
export function useAuth(): ContextValue {
  const auth = useContext(AuthContext);
  if (!auth) throw new Error("AuthProvider missing");
  return auth;
}
