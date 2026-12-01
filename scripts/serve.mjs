/* Run the course locally.
 *
 *   node scripts/serve.mjs          # build to ./ and serve on :4173
 *   PORT=3000 node scripts/serve.mjs
 *   OUT_DIR=public node scripts/serve.mjs
 *
 * No dependencies: Node's http module is enough for a static site.
 */
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const PORT = Number(process.env.PORT || 4173);
const OUT = process.env.OUT_DIR
  ? path.resolve(ROOT, process.env.OUT_DIR)
  : ROOT;

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".ico": "image/x-icon",
  ".woff2": "font/woff2",
  ".woff": "font/woff",
  ".txt": "text/plain; charset=utf-8",
  ".map": "application/json; charset=utf-8"
};

console.log("Building…");
execFileSync(process.execPath, [path.join(ROOT, "scripts", "build.mjs")], {
  stdio: "inherit",
  env: { ...process.env, OUT_DIR: process.env.OUT_DIR || "" }
});

const server = http.createServer((req, res) => {
  try {
    const url = new URL(req.url, "http://localhost");
    let pathname = decodeURIComponent(url.pathname);
    if (pathname.endsWith("/")) pathname += "index.html";

    // Resolve inside OUT only (blocks ../ traversal).
    const filePath = path.normalize(path.join(OUT, pathname));
    if (!filePath.startsWith(OUT + path.sep) && filePath !== OUT) {
      res.writeHead(403).end("Forbidden");
      return;
    }

    if (!fs.existsSync(filePath) || !fs.statSync(filePath).isFile()) {
      res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
      res.end("404 — not found");
      return;
    }

    const ext = path.extname(filePath).toLowerCase();
    const isAsset = pathname.startsWith("/assets/");
    res.writeHead(200, {
      "Content-Type": MIME[ext] || "application/octet-stream",
      "Cache-Control": isAsset
        ? "public, max-age=3600"
        : "no-cache",
      "X-Content-Type-Options": "nosniff"
    });
    fs.createReadStream(filePath).pipe(res);
  } catch (err) {
    res.writeHead(500, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("500 — " + err.message);
  }
});

server.listen(PORT, () => {
  console.log(`\nTrading_Dia running at http://localhost:${PORT}/`);
  console.log(`serving ${path.relative(ROOT, OUT) || "."}  ·  Ctrl+C to stop\n`);
});

for (const sig of ["SIGINT", "SIGTERM"]) {
  process.on(sig, () => server.close(() => process.exit(0)));
}