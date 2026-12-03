import "@/config/endpoints";
import { AuthProvider, useAuth } from "@/features/auth/AuthProvider";
import { LaunchOverlay } from "@/ui/LaunchOverlay";
import { RedDustThemeProvider, useRedDustTheme } from "@/ui/theme";
import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { useCallback, useEffect, useRef, useState } from "react";
import { AccessibilityInfo, Animated, View } from "react-native";

void SplashScreen.preventAutoHideAsync().catch(() => {
  console.warn("[BOOT] Native splash hold failed");
});
SplashScreen.setOptions({ fade: false, duration: 0 });

function useReducedMotion() {
  const [reduce, setReduce] = useState(true);
  useEffect(() => {
    let alive = true;
    let changed = false;
    const sub = AccessibilityInfo.addEventListener(
      "reduceMotionChanged",
      (value) => {
        changed = true;
        setReduce(value);
      },
    );
    void AccessibilityInfo.isReduceMotionEnabled()
      .then((value) => {
        if (alive && !changed) setReduce(value);
      })
      .catch(() => {});
    return () => {
      alive = false;
      sub.remove();
    };
  }, []);
  return reduce;
}

function RootNavigator() {
  const { phase } = useAuth();
  const { c } = useRedDustTheme();
  const reduce = useReducedMotion();
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        animation: reduce ? "none" : "fade",
        contentStyle: { backgroundColor: c.bg },
      }}
    >
      <Stack.Protected guard={phase !== "signedIn"}>
        <Stack.Screen name="sign-in" />
      </Stack.Protected>
      <Stack.Protected guard={phase === "signedIn"}>
        <Stack.Screen name="(app)" />
      </Stack.Protected>
    </Stack>
  );
}

function LaunchRoot() {
  const { c } = useRedDustTheme();
  const [launch, setLaunch] = useState(true);
  const [ready, setReady] = useState(false);
  const opacity = useRef(new Animated.Value(1)).current;
  const reduce = useReducedMotion();
  const reduceRef = useRef(reduce);
  useEffect(() => {
    reduceRef.current = reduce;
  }, [reduce]);
  const onReady = useCallback(() => setReady(true), []);

  useEffect(() => {
    if (!ready) return;
    let alive = true;
    let frame1 = 0;
    let frame2 = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let fadeWatch: ReturnType<typeof setTimeout> | undefined;
    let animation: Animated.CompositeAnimation | undefined;
    const finish = () => {
      if (!alive) return;
      if (fadeWatch !== undefined) clearTimeout(fadeWatch);
      setLaunch(false);
    };
    frame1 = requestAnimationFrame(() => {
      frame2 = requestAnimationFrame(() => {
        if (!alive) return;
        try {
          SplashScreen.hide();
          console.log("[BOOT] Branded splash handoff");
        } catch {
          console.warn("[BOOT] Native splash handoff failed");
        }
        timer = setTimeout(() => {
          if (!alive) return;
          if (reduceRef.current) {
            finish();
            return;
          }
          animation = Animated.timing(opacity, {
            toValue: 0,
            duration: 240,
            useNativeDriver: true,
          });
          fadeWatch = setTimeout(finish, 500);
          animation.start(finish);
        }, 3000);
      });
    });
    return () => {
      alive = false;
      cancelAnimationFrame(frame1);
      cancelAnimationFrame(frame2);
      if (timer !== undefined) clearTimeout(timer);
      if (fadeWatch !== undefined) clearTimeout(fadeWatch);
      animation?.stop();
    };
  }, [ready, opacity]);

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <View
        style={{ flex: 1 }}
        pointerEvents={launch ? "none" : "auto"}
        importantForAccessibility={launch ? "no-hide-descendants" : "auto"}
        accessibilityElementsHidden={launch}
      >
        <RootNavigator />
      </View>
      {launch && <LaunchOverlay opacity={opacity} onReady={onReady} />}
    </View>
  );
}

function ThemedRoot() {
  const { mode, c } = useRedDustTheme();
  const base = mode === "dark" ? DarkTheme : DefaultTheme;
  const navTheme = {
    ...base,
    colors: {
      ...base.colors,
      primary: c.brand,
      background: c.bg,
      card: c.surface,
      text: c.text,
      border: c.border,
      notification: c.brand,
    },
  };
  return (
    <ThemeProvider value={navTheme}>
      <AuthProvider>
        <StatusBar style={mode === "dark" ? "light" : "dark"} />
        <LaunchRoot />
      </AuthProvider>
    </ThemeProvider>
  );
}

export default function RootLayout() {
  return (
    <RedDustThemeProvider mode="dark">
      <ThemedRoot />
    </RedDustThemeProvider>
  );
}
