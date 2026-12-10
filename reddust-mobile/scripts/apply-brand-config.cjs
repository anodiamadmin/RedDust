const fs = require("node:fs");
const path = require("node:path");
const root = path.resolve(__dirname, "..");
const configPath = path.join(root, "app.json");
const data = JSON.parse(fs.readFileSync(configPath, "utf8"));
const e = data.expo;
if (
  !e ||
  e.slug !== "reddust-mobile" ||
  e.android?.package !== "com.anodiam.reddustmobile" ||
  e.ios?.bundleIdentifier !== "com.anodiam.reddust" ||
  e.scheme !== "reddustmobile"
) {
  throw new Error("Review actual app identity before applying branding");
}
const brand = "./assets/brand/";
const files = [
  "icon.png",
  "adaptive-foreground.png",
  "adaptive-background.png",
  "adaptive-monochrome.png",
  "splash-mark.png",
  "splash-art.png",
];
for (const name of files) {
  if (!fs.existsSync(path.join(root, brand, name))) {
    throw new Error(`Missing approved brand asset: ${name}`);
  }
}
const matches = (e.plugins || []).filter(
  (p) => (Array.isArray(p) ? p[0] : p) === "expo-splash-screen",
);
if (matches.length !== 1) throw new Error("Review splash plugin count");
e.name = "RedDust";
e.icon = brand + "icon.png";
e.userInterfaceStyle = "dark";
e.backgroundColor = "#111114";
e.ios.icon = brand + "icon.png";
e.android.adaptiveIcon = {
  foregroundImage: brand + "adaptive-foreground.png",
  backgroundImage: brand + "adaptive-background.png",
  monochromeImage: brand + "adaptive-monochrome.png",
  backgroundColor: "#C12B19",
};
e.plugins = e.plugins.map((p) => {
  if ((Array.isArray(p) ? p[0] : p) !== "expo-splash-screen") return p;
  const old = Array.isArray(p) ? p[1] : {};
  // Replace theme/platform splash overrides deliberately.
  const { dark, android, ios, ...rest } = old || {};
  return [
    "expo-splash-screen",
    {
      ...rest,
      backgroundColor: "#111114",
      image: brand + "splash-mark.png",
      imageWidth: 112,
      resizeMode: "contain",
    },
  ];
});
fs.writeFileSync(configPath, JSON.stringify(data, null, 2) + "\n");
console.log("Brand config updated; inspect git diff and rebuild.");
