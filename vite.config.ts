import { createHash } from "node:crypto";
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import react from "@vitejs/plugin-react";
import type { Plugin } from "vite";
import { defineConfig } from "vitest/config";

// Writes sw.js (from src/sw.js) with the list of everything in the build,
// and a version that changes when any of it does.
function offline(): Plugin {
  let outDir = "dist";
  return {
    name: "allin-offline",
    apply: "build",
    configResolved(config) {
      outDir = resolve(config.root, config.build.outDir);
    },
    closeBundle() {
      const files = readdirSync(outDir, { recursive: true, withFileTypes: true })
        .filter((f) => f.isFile() && f.name !== "sw.js" && !f.name.startsWith(".") && !f.parentPath.endsWith("launch"))
        .map((f) => join(f.parentPath, f.name).slice(outDir.length + 1))
        .sort();
      const source = readFileSync("src/sw.js", "utf8");
      const hash = createHash("sha256").update(source);
      for (const f of files) hash.update(f).update(readFileSync(join(outDir, f)));
      // (index.html is stored as "./", the address the app opens at.)
      // (Launch pictures are the phone's to keep, once, when the app is installed.)
      const list = files.map((f) => (f === "index.html" ? "./" : f));
      writeFileSync(join(outDir, "sw.js"), source.replace("__VERSION__", hash.digest("hex").slice(0, 12)).replace("__FILES__", JSON.stringify(list)));
    },
  };
}

export default defineConfig({
  base: "/allin/",
  plugins: [react(), offline()],
  // Also reachable from a phone on this Mac's Tailscale name.
  test: { include: ["src/**/*.test.ts", "shared/**/*.test.ts"] }, // (the worker's run in its own runtime)
  server: { allowedHosts: [".ts.net"] },
});
