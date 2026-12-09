// Copies the normalizer's multiplayer.json into the page's data folder and records which build it is.
//
//   pnpm data:import <normalized folder or multiplayer.json>
//
// Example:
//   pnpm data:import "C:\Users\andre\Documents\dow4\dow4-extract\27144697\normalized"
import { copyFileSync, existsSync, readFileSync, statSync, writeFileSync, mkdirSync } from "node:fs";
import { join, resolve } from "node:path";

const arg = process.argv[2];
if (!arg) {
  console.error("Give the normalized folder (or its multiplayer.json), for example:");
  console.error('  pnpm data:import "C:\\Users\\andre\\Documents\\dow4\\dow4-extract\\27144697\\normalized"');
  process.exit(1);
}
let src = resolve(arg);
if (existsSync(src) && statSync(src).isDirectory()) src = join(src, "multiplayer.json");
if (!existsSync(src)) {
  console.error(`Not found: ${src}`);
  process.exit(1);
}

const doc = JSON.parse(readFileSync(src, "utf8"));
const meta = doc.meta ?? {};
if (meta.schema_version !== 1) {
  console.error(`This page reads schema version 1; the file says ${meta.schema_version}. Update the page first.`);
  process.exit(1);
}
if (meta.mode !== "multiplayer") {
  console.error("That looks like full.json. Import multiplayer.json instead.");
  process.exit(1);
}

const outDir = new URL("../packages/web/public/data/", import.meta.url);
mkdirSync(outDir, { recursive: true });
const file = `multiplayer-${meta.build}.json`;
copyFileSync(src, new URL(file, outDir));
const manifest = {
  current: file,
  build: meta.build,
  version: meta.version,
  extracted_at: meta.extracted_at,
  normalized_at: meta.normalized_at,
  imported_at: new Date().toISOString(),
  counts: meta.counts,
};
writeFileSync(new URL("manifest.json", outDir), JSON.stringify(manifest, null, 2) + "\n");

const total = Object.values(meta.counts ?? {}).reduce((a, b) => a + b, 0);
console.log(`Imported build ${meta.build}: ${total} entities -> packages/web/public/data/${file}`);
console.log("Next: pnpm dev to look at it, or pnpm run deploy to publish it.");
