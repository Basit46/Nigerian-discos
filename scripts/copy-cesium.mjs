import { cpSync, rmSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";

const require = createRequire(import.meta.url);
const source = join(dirname(require.resolve("cesium/package.json")), "Build", "Cesium");
const target = join(process.cwd(), "public", "cesium");

rmSync(target, { recursive: true, force: true });
for (const entry of ["Cesium.js", "Assets", "ThirdParty", "Widgets", "Workers"]) {
  cpSync(join(source, entry), join(target, entry), { recursive: true });
}
