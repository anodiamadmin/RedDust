import { DarkTheme, DefaultTheme, ThemeProvider } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { useEffect } from "react";
import { useColorScheme } from "react-native";

import { AnimatedSplashOverlay } from "@/components/animated-icon";
import AppTabs from "@/components/app-tabs";
import "@/config/endpoints";

// TEMPORARY TEST IMPORT - remove after verification.
import { checkInstallationId } from "@/features/auth/installationId";

SplashScreen.preventAutoHideAsync();

export default function TabLayout() {
  const colorScheme = useColorScheme();

  // =====================================================
  // TEMPORARY TEST - START
  // Step 19D.7.2-G.2
  // Remove this block after successful verification.
  // =====================================================

  useEffect(() => {
    if (__DEV__) {
      void checkInstallationId().catch(() => {
        console.error("Installation ID check: FAIL");
      });
    }
  }, []);

  // =====================================================
  // TEMPORARY TEST - END
  // =====================================================

  return (
    <ThemeProvider value={colorScheme === "dark" ? DarkTheme : DefaultTheme}>
      <AnimatedSplashOverlay />
      <AppTabs />
    </ThemeProvider>
  );
}
