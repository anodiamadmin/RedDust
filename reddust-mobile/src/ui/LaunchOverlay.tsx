import { useEffect, useState } from "react";

import {
  Animated,
  Image,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from "react-native";

import { SafeAreaView } from "react-native-safe-area-context";

import { useRedDustTheme } from "./theme";

/*
 * RedDust branded splash assets.
 */

const ART = require("../../assets/brand/splash-art.png");

const MARK = require("../../assets/brand/splash-mark.png");

const COMPANY = require("../../assets/brand/company-logo.png");

/*
 * Props supplied by the root launch controller.
 */

type Props = {
  opacity: Animated.Value;
  onReady: () => void;
};

type ImageState = "loading" | "loaded" | "failed";

/*
 * Presentation-only splash component.
 *
 * The root layout controls native splash handoff,
 * three-second hold and fade animation.
 */

export function LaunchOverlay({ opacity, onReady }: Props) {
  const { c } = useRedDustTheme();

  const { width, height } = useWindowDimensions();

  const [laidOut, setLaidOut] = useState(false);

  const [art, setArt] = useState<ImageState>("loading");

  const [mark, setMark] = useState<ImageState>("loading");

  const [company, setCompany] = useState<ImageState>("loading");

  const [fallback, setFallback] = useState(false);

  /*
   * Responsive logo dimensions in logical units.
   */

  const markSize = Math.min(width * 0.68, height * 0.32, 280);

  const companyWidth = Math.min(width * 0.56, 220);

  const companyHeight = (companyWidth * 682) / 2048;

  /*
   * Determine when all local images have completed
   * loading or reported an error.
   */

  const ready =
    art !== "loading" && mark !== "loading" && company !== "loading";

  /*
   * Prevent an indefinitely held native splash
   * if an image does not report completion.
   */

  useEffect(() => {
    if (ready) return;

    const timer = setTimeout(() => {
      setFallback(true);

      console.warn("[BOOT] Splash asset readiness deadline");
    }, 5000);

    return () => clearTimeout(timer);
  }, [ready]);

  /*
   * Notify the root launch controller once the
   * splash layout and assets are prepared.
   */

  useEffect(() => {
    if (laidOut && (ready || fallback)) {
      onReady();
    }
  }, [laidOut, ready, fallback, onReady]);

  return (
    <Animated.View
      accessibilityViewIsModal
      onLayout={({ nativeEvent }) => {
        const { width, height } = nativeEvent.layout;

        if (width > 0 && height > 0) {
          setLaidOut(true);
        }
      }}
      style={[
        StyleSheet.absoluteFill,
        {
          opacity,
          zIndex: 100,
          elevation: 100,
          backgroundColor: c.bg,
        },
      ]}
    >
      {/* LAYER 1 — Complete background artwork */}

      <Image
        source={ART}
        resizeMode="stretch"
        accessible={false}
        fadeDuration={0}
        style={styles.backgroundImage}
        onLoad={() => {
          setArt("loaded");
          console.log("[BOOT] Splash artwork loaded");
        }}
        onError={() => {
          setArt("failed");
          console.warn("[BOOT] Splash artwork failed");
        }}
      />

      {/* LAYER 2 — Safe-area branded content */}

      <SafeAreaView style={styles.safeArea}>
        {/* Upper and middle branding group */}

        <View style={styles.mainSection}>
          <View style={styles.brandGroup}>
            {/* RedDust cream R/road and orange sun */}

            <Image
              source={MARK}
              resizeMode="contain"
              accessibilityLabel="RedDust logo"
              fadeDuration={0}
              style={{
                width: markSize,
                height: markSize,
              }}
              onLoad={() => {
                setMark("loaded");
                console.log("[BOOT] RedDust mark loaded");
              }}
              onError={() => {
                setMark("failed");
                console.warn("[BOOT] RedDust mark failed");
              }}
            />

            {(mark === "failed" || (fallback && mark === "loading")) && (
              <Text style={styles.markFallback}>R</Text>
            )}

            <Text style={[styles.title, { color: c.text }]}>RedDust</Text>

            <Text style={[styles.subtitle, { color: c.text }]}>
              Multimodal Conversational{"\n"}
              Agentic AI Platform
            </Text>
          </View>
        </View>

        {/* LAYER 3 — Developer attribution */}

        <View style={styles.footer}>
          <Text style={[styles.developedBy, { color: c.text }]}>
            Developed by:
          </Text>

          {/* Actual Anodiam company logo */}

          <Image
            source={COMPANY}
            resizeMode="contain"
            accessibilityLabel="Anodiam"
            fadeDuration={0}
            style={{
              width: companyWidth,
              height: companyHeight,
            }}
            onLoad={() => {
              setCompany("loaded");
              console.log("[BOOT] Anodiam logo loaded");
            }}
            onError={() => {
              setCompany("failed");
              console.warn("[BOOT] Anodiam logo failed");
            }}
          />

          {(company === "failed" || (fallback && company === "loading")) && (
            <Text style={styles.companyFallback}>Anodiam</Text>
          )}
        </View>
      </SafeAreaView>
    </Animated.View>
  );
}

/*
 * Reusable splash-screen styling.
 */

const styles = StyleSheet.create({
  backgroundImage: {
    position: "absolute",
    top: 0,
    left: 0,
    width: "100%",
    height: "100%",
  },

  safeArea: {
    flex: 1,
    paddingHorizontal: 24,
    paddingTop: 16,
    paddingBottom: 24,
  },

  mainSection: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },

  brandGroup: {
    width: "100%",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
  },

  title: {
    fontSize: 42,
    fontWeight: "700",
    textAlign: "center",
    letterSpacing: -0.8,
  },

  subtitle: {
    fontSize: 16,
    fontWeight: "400",
    lineHeight: 24,
    textAlign: "center",
    maxWidth: 340,
    paddingHorizontal: 4,
  },

  footer: {
    alignItems: "center",
    justifyContent: "center",
    paddingTop: 16,
    paddingBottom: 16,
    gap: 4,
  },

  developedBy: {
    fontSize: 14,
    fontWeight: "400",
    textAlign: "center",
  },

  markFallback: {
    color: "#FF784B",
    fontSize: 48,
    fontWeight: "700",
  },

  companyFallback: {
    color: "#FF784B",
    fontSize: 26,
    fontWeight: "700",
    textAlign: "center",
  },
});
