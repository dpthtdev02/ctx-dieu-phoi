#!/usr/bin/env node
/**
 * Server chạy LOCAL (node server.js): phục vụ file tĩnh + các API ở api/_lib/core.js (cùng code với Vercel Functions),
 * dữ liệu lưu trong data/ (xem api/_lib/file-store.js). Trên Vercel không dùng file này — Vercel chạy thư mục api/.
 */
const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const { handleApi } = require("./api/_lib/core");
const { getStore } = require("./api/_lib/store");
const { APP_KEY, APP_SECRET } = require("./api/_lib/config");

const ROOT = __dirname;
const PORT = Number(process.env.PORT) || 8080;

const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".json": "application/json", ".png": "image/png", ".jpg": "image/jpeg", ".svg": "image/svg+xml", ".pdf": "application/pdf", ".md": "text/markdown; charset=utf-8", ".csv": "text/csv; charset=utf-8" };
/** File không được phục vụ: mã nguồn server/API (chứa key), dữ liệu GPS, thư mục ẩn. */
const hidden = (rel) => rel.split("/").some((s) => s.startsWith(".")) || rel === "server.js" || rel === "package.json" || rel.startsWith("data/") || rel.startsWith("api/");

function serveStatic(req, res, url) {
  if (req.method !== "GET" && req.method !== "HEAD") { res.writeHead(405); return res.end(); }
  let rel;
  try { rel = decodeURIComponent(url.pathname).replace(/^\/+/, ""); } catch { res.writeHead(400); return res.end(); }
  if (!rel) rel = "index.html";
  const file = path.resolve(ROOT, rel);
  if (!file.startsWith(ROOT + path.sep) || hidden(path.relative(ROOT, file).split(path.sep).join("/"))) { res.writeHead(404); return res.end("Not found"); }
  fs.stat(file, (err, st) => {
    if (err || !st.isFile()) { res.writeHead(404); return res.end("Not found"); }
    res.writeHead(200, { "content-type": TYPES[path.extname(file).toLowerCase()] || "application/octet-stream", "content-length": st.size, "cache-control": "no-cache" });
    if (req.method === "HEAD") return res.end();
    fs.createReadStream(file).pipe(res);
  });
}

http.createServer((req, res) => {
  const url = new URL(req.url, "http://localhost");
  if (url.pathname.startsWith("/api/")) handleApi(req, res);
  else serveStatic(req, res, url);
}).listen(PORT, async () => {
  const n = Object.keys(await getStore().getMapping()).length;
  console.log(`CTX điều phối: http://localhost:${PORT}  (${n} thiết bị cấu hình, webhook ${APP_KEY && APP_SECRET ? "đang bật" : "CHƯA cấu hình APP_KEY/APP_SECRET"})`);
});
