// THE iOS APP BUILD (`npm run build:native`; docs/native-ios.md). The website's own config, with two
// changes: Capacitor serves the page from capacitor://localhost/, so the assets live at the root and
// not under /Climbing-App/; and it builds into dist-native/, so a native build can never be deployed
// to Pages by mistake. Its env (.env.native) is loaded because the script passes --mode native.
import { mergeConfig } from "vite";
import base from "./vite.config.js";

export default mergeConfig(base, {
  base: "/",
  // No source maps: the website keeps hidden ones for crash reports (deploy.yml moves them out of dist/),
  // but here every file in the folder is copied into the app bundle that ships to every phone.
  build: { outDir: "dist-native", sourcemap: false },
});
