import { createContext, useContext, type PropsWithChildren } from "react";
import { StyleSheet } from "react-native";

export type ThemeMode = "dark" | "light";
export const palettes = {
  dark: {
    bg: "#111114",
    surface: "#1D1D22",
    raised: "#29292F",
    border: "#414148",
    text: "#FFF4E8",
    muted: "#BCB7B2",
    brand: "#FF784B",
    brandDeep: "#C12B19",
    disabled: "#85858D",
    green: "#167744",
    red: "#C52D39",
    speaker: "#58F39A",
    onCall: "#FFFFFF",
    dangerText: "#FF9D9D",
  },
  light: {
    bg: "#FFF8F1",
    surface: "#FFFFFF",
    raised: "#F3E9E1",
    border: "#C8BDB5",
    text: "#222126",
    muted: "#5E5754",
    brand: "#A93D1D",
    brandDeep: "#C12B19",
    disabled: "#77747A",
    green: "#167744",
    red: "#C52D39",
    speaker: "#14753B",
    onCall: "#FFFFFF",
    dangerText: "#A31D2C",
  },
} as const;
export type Palette = (typeof palettes)[ThemeMode];
export const spacing = { xs: 4, sm: 8, md: 16, lg: 24, xl: 32 };
export const radius = { card: 24, pill: 999, control: 16 };
export const type = StyleSheet.create({
  brand: { fontSize: 32, fontWeight: "700", letterSpacing: -1 },
  title: { fontSize: 26, fontWeight: "700", letterSpacing: -0.5 },
  subtitle: { fontSize: 18, fontWeight: "600" },
  body: { fontSize: 16, lineHeight: 24 },
  caption: { fontSize: 13, lineHeight: 19 },
});
const Context = createContext<ThemeMode>("dark");
export function RedDustThemeProvider({
  children,
  mode = "dark",
}: PropsWithChildren<{ mode?: ThemeMode }>) {
  return <Context.Provider value={mode}>{children}</Context.Provider>;
}
export function useRedDustTheme() {
  const mode = useContext(Context);
  return { mode, c: palettes[mode], spacing, radius, type };
}
