// Bundles the viewer for the check-in app (GitHub Pages serves files as they are, there is no build there).
import { copyFile, mkdir, stat } from "node:fs/promises";
import { gzipSync } from "node:zlib";
import { readFileSync } from "node:fs";
import { build } from "esbuild";

await build({
  entryPoints: ["src/embed.tsx"], outfile: "body-viewer.js", bundle: true, minify: true, format: "iife",
  target: ["es2020", "safari15"], jsx: "automatic", define: { "process.env.NODE_ENV": '"production"' }, legalComments: "linked",
});
await mkdir("draco", { recursive: true });
for (const f of ["draco_decoder.wasm", "draco_wasm_wrapper.js"]) await copyFile(`node_modules/three/examples/jsm/libs/draco/gltf/${f}`, `draco/${f}`);
for (const f of ["body-viewer.js", "avatar_female.glb", "avatar_male.glb", "draco/draco_decoder.wasm", "draco/draco_wasm_wrapper.js"])
  console.log(f.padEnd(30), `${((await stat(f)).size / 1024).toFixed(0)} KB`, `(${(gzipSync(readFileSync(f)).length / 1024).toFixed(0)} KB gzip)`);
