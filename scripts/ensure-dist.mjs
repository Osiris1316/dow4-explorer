// wrangler dev needs the assets folder to exist even when Vite serves the page.
import { mkdirSync, existsSync, writeFileSync } from "node:fs";

const dir = new URL("../packages/web/dist/", import.meta.url);
if (!existsSync(dir)) {
  mkdirSync(dir, { recursive: true });
  writeFileSync(new URL("index.html", dir), "<!doctype html><p>Run pnpm build, or open the Vite page on port 5173.</p>\n");
}
