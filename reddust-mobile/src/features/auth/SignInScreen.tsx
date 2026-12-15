import { Brand, Card, Copy, Screen } from "@/ui/Primitives";
import { useRedDustTheme } from "@/ui/theme";
import { GoogleSigninButton } from "@react-native-google-signin/google-signin";
import { useRef, useState } from "react";
import { ActivityIndicator, View, useWindowDimensions } from "react-native";
import { useAuth } from "./AuthProvider";

export default function SignInScreen() {
  const { phase, signIn, warning } = useAuth();
  const { c, type } = useRedDustTheme();
  const { width } = useWindowDimensions();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const locked = useRef(false);
  const press = async () => {
    if (locked.current || phase !== "signedOut") return;
    locked.current = true;
    setBusy(true);
    setError(null);
    try {
      await signIn();
    } catch {
      setError("Sign-in could not be completed. Please try again.");
    } finally {
      locked.current = false;
      setBusy(false);
    }
  };
  return (
    <Screen>
      <View style={{ flex: 1, justifyContent: "center", gap: 32 }}>
        <Brand />
        {phase === "bootstrapping" ? (
          <View style={{ gap: 16 }}>
            <ActivityIndicator color={c.brand} />
            <Copy
              accessibilityLiveRegion="polite"
              style={{ textAlign: "center" }}
            >
              Checking your RedDust session…
            </Copy>
          </View>
        ) : (
          <Card>
            <Copy
              accessibilityRole="header"
              style={[type.title, { textAlign: "center" }]}
            >
              Welcome to RedDust
            </Copy>
            <Copy style={{ color: c.muted, textAlign: "center" }}>
              Sign in to continue to your voice workspace.
            </Copy>
            <View style={{ alignItems: "center", gap: 12 }}>
              <GoogleSigninButton
                size={GoogleSigninButton.Size.Wide}
                color={GoogleSigninButton.Color.Light}
                style={{
                  width: Math.min(240, Math.max(160, width - 100)),
                  height: 48,
                }}
                disabled={busy}
                onPress={() => {
                  void press();
                }}
              />
              {busy ? <ActivityIndicator color={c.brand} /> : null}
            </View>
            {error ? (
              <Copy accessibilityRole="alert" style={{ color: c.dangerText }}>
                {error}
              </Copy>
            ) : null}
            {warning ? (
              <Copy accessibilityRole="alert" style={{ color: c.dangerText }}>
                {warning}
              </Copy>
            ) : null}
          </Card>
        )}
        <Copy style={[type.caption, { color: c.muted, textAlign: "center" }]}>
          Developed by Anodiam
        </Copy>
      </View>
    </Screen>
  );
}
