import { NativeTabs } from "expo-router/unstable-native-tabs";

import { useRedDustTheme } from "@/ui/theme";

/*
 * RedDust native bottom tab navigation.
 *
 * Expo SDK 56
 *
 * Call    → index.tsx
 * Explore → explore.tsx
 *
 * Both routes remain within the authenticated route group.
 */

export default function AppTabs() {
  const { c } = useRedDustTheme();

  return (
    <NativeTabs
      backgroundColor={c.surface}
      indicatorColor={c.raised}
      iconColor={{
        default: c.muted,
        selected: c.brand,
      }}
      labelStyle={{
        default: { color: c.muted },
        selected: { color: c.text },
      }}
    >
      {/* CALL TAB — Outline house icon */}

      <NativeTabs.Trigger name="index">
        <NativeTabs.Trigger.Label>Call</NativeTabs.Trigger.Label>

        {/*
         * Density-specific assets:
         * home.png     — 24 × 24 px (1x)
         * home@2x.png  — 48 × 48 px (2x)
         * home@3x.png  — 72 × 72 px (3x)
         *
         * Reference only the base filename.
         */}

        <NativeTabs.Trigger.Icon
          src={require("@/assets/images/tabIcons/home.png")}
          renderingMode="template"
        />
      </NativeTabs.Trigger>

      {/* EXPLORE TAB — Outline compass icon */}

      <NativeTabs.Trigger name="explore">
        <NativeTabs.Trigger.Label>Explore</NativeTabs.Trigger.Label>

        {/*
         * Density-specific assets:
         * explore.png     — 24 × 24 px (1x)
         * explore@2x.png  — 48 × 48 px (2x)
         * explore@3x.png  — 72 × 72 px (3x)
         *
         * Reference only the base filename.
         */}

        <NativeTabs.Trigger.Icon
          src={require("@/assets/images/tabIcons/explore.png")}
          renderingMode="template"
        />
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}
