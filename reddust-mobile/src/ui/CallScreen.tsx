import FontAwesome from "@expo/vector-icons/FontAwesome";
import { Pressable, View } from "react-native";
import { Brand, Card, Copy, Screen } from "./Primitives";
import { useRedDustTheme } from "./theme";

type Props = {
  name: string;
  status: string;
  starting: boolean;
  ending: boolean;
  hasStream: boolean;
  speakerOn: boolean;
  logoutPending: boolean;
  onStart: () => void;
  onStop: () => void;
  onSpeaker: () => void;
  onSignOut: () => void;
};
export function CallScreen(p: Props) {
  const { c, type, radius } = useRedDustTheme();
  const active = p.starting || p.hasStream;
  const routeDisabled = !p.hasStream || p.logoutPending;
  const callDisabled = p.logoutPending || p.ending;
  const callLabel = p.ending
    ? "Ending call…"
    : p.starting
    ? "Cancel call"
    : p.hasStream
      ? "Hang up"
      : "Start call";
  const routeLabel = !p.hasStream
    ? "Earpiece"
    : p.speakerOn
      ? "Loudspeaker"
      : "Earpiece";
  return (
    <Screen tab>
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
          flexWrap: "wrap",
          gap: 12,
        }}
      >
        <Brand compact />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Sign out"
          disabled={p.logoutPending}
          onPress={p.onSignOut}
          style={{
            minHeight: 48,
            paddingHorizontal: 12,
            justifyContent: "center",
            opacity: p.logoutPending ? 0.5 : 1,
          }}
        >
          <Copy style={{ color: c.brand, fontWeight: "600" }}>Sign out</Copy>
        </Pressable>
      </View>
      <Card>
        <Copy accessibilityRole="header" style={type.title}>
          Voice workspace
        </Copy>
        <Copy style={{ color: c.muted }}>Signed in as {p.name}</Copy>
        <Copy style={type.caption}>Local Echo • Development</Copy>
        <View style={{ alignItems: "center", gap: 12, paddingVertical: 12 }}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={callLabel}
            accessibilityState={{ disabled: callDisabled }}
            disabled={callDisabled}
            onPress={active ? p.onStop : p.onStart}
            style={({ pressed }) => ({
              width: 112,
              height: 112,
              borderRadius: 56,
              alignItems: "center",
              justifyContent: "center",
              backgroundColor: active || p.ending ? c.red : c.green,
              opacity: callDisabled ? 0.5 : pressed ? 0.78 : 1,
            })}
          >
            <FontAwesome
              name="phone"
              size={48}
              color={c.onCall}
              accessible={false}
            />
          </Pressable>
          <Copy style={type.subtitle}>{callLabel}</Copy>
        </View>
        <View
          style={{
            backgroundColor: c.raised,
            borderRadius: radius.control,
            padding: 12,
          }}
        >
          <Copy accessibilityLiveRegion="polite" style={{ color: c.muted }}>
            {p.status}
          </Copy>
        </View>
      </Card>
      <View style={{ flex: 1, justifyContent: "flex-end", minHeight: 120 }}>
        <View
          style={{
            flexDirection: "row",
            justifyContent: "space-between",
            alignItems: "flex-start",
          }}
        >
          <View style={{ alignItems: "center", width: 108, gap: 8 }}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={
                p.speakerOn ? "Switch to earpiece" : "Switch to loudspeaker"
              }
              accessibilityState={{
                disabled: routeDisabled,
                selected: p.hasStream && p.speakerOn,
              }}
              disabled={routeDisabled}
              onPress={p.onSpeaker}
              style={({ pressed }) => ({
                width: 64,
                height: 64,
                borderRadius: 32,
                backgroundColor: c.raised,
                borderWidth: 1,
                borderColor:
                  !routeDisabled && p.speakerOn ? c.speaker : c.border,
                alignItems: "center",
                justifyContent: "center",
                opacity: pressed ? 0.75 : 1,
              })}
            >
              <FontAwesome
                name={p.hasStream && p.speakerOn ? "volume-up" : "volume-off"}
                size={29}
                color={
                  routeDisabled
                    ? c.disabled
                    : p.speakerOn
                      ? c.speaker
                      : c.onCall
                }
                accessible={false}
              />
            </Pressable>
            <Copy
              style={[
                type.caption,
                {
                  textAlign: "center",
                  color: routeDisabled ? c.disabled : c.text,
                },
              ]}
            >
              {routeLabel}
            </Copy>
          </View>
          {/* Space reserved for future call controls; not interactive. */}
          <View style={{ flex: 1 }} />
        </View>
        <Copy style={[type.caption, { color: c.muted, marginTop: 24 }]}>
          RedDust voice development workspace
        </Copy>
      </View>
    </Screen>
  );
}
