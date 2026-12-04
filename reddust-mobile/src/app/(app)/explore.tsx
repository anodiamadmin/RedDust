import { Brand, Card, Copy, Screen } from "@/ui/Primitives";
import { useRedDustTheme } from "@/ui/theme";

export default function ExploreScreen() {
  const { c, type } = useRedDustTheme();

  return (
    <Screen tab>
      <Brand compact />
      <Copy accessibilityRole="header" style={type.title}>
        Explore RedDust
      </Copy>
      <Card>
        <Copy style={type.subtitle}>Voice workspace</Copy>
        <Copy style={{ color: c.muted }}>
          Use the Call tab to test the current local voice echo.
        </Copy>
      </Card>
      <Card>
        <Copy style={type.subtitle}>What comes next</Copy>
        <Copy style={{ color: c.muted }}>
          Multimodal conversations and agent workflows are planned. These
          capabilities will be progressively enabled in future development
          builds.
        </Copy>
      </Card>
      <Copy style={[type.caption, { color: c.muted }]}>
        Developed by Anodiam
      </Copy>
    </Screen>
  );
}
