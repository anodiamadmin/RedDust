import type { PropsWithChildren } from "react";
import { Image, ScrollView, Text, View, type TextProps } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRedDustTheme } from "./theme";

export function Screen({
  children,
  tab = false,
}: PropsWithChildren<{ tab?: boolean }>) {
  const { c, spacing } = useRedDustTheme();
  return (
    <SafeAreaView
      style={{ flex: 1, backgroundColor: c.bg }}
      edges={
        tab ? ["top", "left", "right"] : ["top", "bottom", "left", "right"]
      }
    >
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{
          flexGrow: 1,
          padding: spacing.lg,
          gap: spacing.lg,
          width: "100%",
          maxWidth: 560,
          alignSelf: "center",
        }}
      >
        {children}
      </ScrollView>
    </SafeAreaView>
  );
}
export function Copy({ style, ...props }: TextProps) {
  const { c, type } = useRedDustTheme();
  return <Text {...props} style={[type.body, { color: c.text }, style]} />;
}
export function Card({ children }: PropsWithChildren) {
  const { c, radius, spacing } = useRedDustTheme();
  return (
    <View
      style={{
        backgroundColor: c.surface,
        borderColor: c.border,
        borderWidth: 1,
        borderRadius: radius.card,
        padding: spacing.lg,
        gap: spacing.md,
      }}
    >
      {children}
    </View>
  );
}
export function Brand({ compact = false }: { compact?: boolean }) {
  const { c, type } = useRedDustTheme();
  return (
    <View
      style={{
        alignItems: "center",
        gap: 8,
        flexDirection: compact ? "row" : "column",
      }}
    >
      <Image
        source={require("../../assets/brand/splash-mark.png")}
        style={{ width: compact ? 36 : 88, height: compact ? 36 : 88 }}
        resizeMode="contain"
        accessible={false}
      />
      <Copy
        accessibilityRole="header"
        style={[compact ? type.subtitle : type.brand, { color: c.text }]}
      >
        RedDust
      </Copy>
    </View>
  );
}
