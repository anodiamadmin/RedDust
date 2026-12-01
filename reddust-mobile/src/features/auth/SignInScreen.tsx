import { useRef, useState } from "react";
import { ActivityIndicator, Button, Text, View } from "react-native";
import { useAuth } from "./AuthProvider";

export default function SignInScreen() {
  const { phase, signIn, warning } = useAuth();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const locked = useRef(false);
  if (phase === "bootstrapping") {
    return (
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
        <ActivityIndicator />
        <Text>Checking your RedDust session…</Text>
      </View>
    );
  }
  const press = async () => {
    if (locked.current) return;
    locked.current = true;
    setBusy(true);
    setError(null);
    try {
      const outcome = await signIn();
      if (outcome === "cancelled") return;
      // Root Stack.Protected will display the echo tabs on success.
    } catch {
      setError(
        "Sign-in could not be completed. Check Google/RedDust access and retry.",
      );
    } finally {
      locked.current = false;
      setBusy(false);
    }
  };
  return (
    <View
      style={{
        flex: 1,
        padding: 28,
        gap: 20,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <Text style={{ fontSize: 24, fontWeight: "700" }}>RedDust</Text>
      <Text>Sign in with an approved Google account to use Echo Call.</Text>
      <Button
        title={busy ? "Signing in…" : "Sign in with Google"}
        disabled={busy}
        onPress={() => {
          void press();
        }}
      />
      {error ? <Text accessibilityRole="alert">{error}</Text> : null}
      {warning ? <Text accessibilityRole="alert">{warning}</Text> : null}
    </View>
  );
}
