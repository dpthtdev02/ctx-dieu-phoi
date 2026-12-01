#!/usr/bin/env node
/**
 * Hệ thống thông tin điều phối CTX: một tiến trình Node (≥ 22.13, không cần npm install).
 *   - Dữ liệu: SQLite ở data/ctx.db (lib/db.js), file tải lên ở data/uploads/.
 *   - Trang xem: index.html + app.js đọc /api/public.   Trang nhập liệu: admin.html + admin.js.
 * Biến môi trường: PORT (mặc định 8080), DATA_DIR (mặc định ./data), ADMIN_PASSWORD (mật khẩu admin lần đầu),
 * CSDG_URL / CSDG_READ_TOKEN (nguồn GPS, xem lib/config.js).
 */
const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const { openDb, ensureAdmin } = require("./lib/db");
const { createApi } = require("./lib/api");

const ROOT = __dirname;
const PORT = Number(process.env.PORT) || 8080;
const DATA_DIR = path.resolve(process.env.DATA_DIR || path.join(ROOT, "data"));
const UPLOAD_DIR = path.join(DATA_DIR, "uploads");

const db = openDb(path.join(DATA_DIR, "ctx.db"));
const newPw = ensureAdmin(db, process.env.ADMIN_PASSWORD);
if (newPw) console.log(`Đã tạo tài khoản quản trị: admin / ${newPw}  (đổi ngay ở trang /admin.html)`);

// Chuyển danh sách thiết bị GPS từ bản cũ (data/device-map.json) vào DB một lần
const oldMap = path.join(DATA_DIR, "device-map.json");
if (fs.existsSync(oldMap) && !db.prepare("SELECT 1 FROM gps_devices LIMIT 1").get()) {
  try {
    const ins = db.prepare("INSERT OR IGNORE INTO gps_devices (code, car_code) VALUES (?, ?)");
    for (const [k, v] of Object.entries(JSON.parse(fs.readFileSync(oldMap, "utf8")))) ins.run(k, String(v || ""));
    fs.renameSync(oldMap, `${oldMap}.imported`);
  } catch (e) { console.error("Không nhập được device-map.json:", e.message); }
}

const handleApi = createApi({ db, uploadDir: UPLOAD_DIR });

const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".json": "application/json",
  ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp", ".gif": "image/gif", ".svg": "image/svg+xml",
  ".mp4": "video/mp4", ".webm": "video/webm", ".mov": "video/quicktime", ".pdf": "application/pdf", ".md": "text/markdown; charset=utf-8", ".csv": "text/csv; charset=utf-8" };
/** Không phục vụ: mã nguồn server, dữ liệu, file ẩn. */
const hidden = (rel) => rel.split("/").some((s) => s.startsWith(".")) || ["server.js", "package.json", "test.js"].includes(rel) || /^(data|lib|node_modules)\//.test(rel);

function sendFile(req, res, file, extraHeaders = {}) {
  fs.stat(file, (err, st) => {
    if (err || !st.isFile()) { res.writeHead(404); return res.end("Not found"); }
    const headers = { "content-type": TYPES[path.extname(file).toLowerCase()] || "application/octet-stream", "x-content-type-options": "nosniff", "cache-control": "no-cache", ...extraHeaders };
    // Video cần Range để tua
    const range = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range || "");
    if (range && (range[1] || range[2])) {
      const start = range[1] ? Number(range[1]) : Math.max(st.size - Number(range[2]), 0);
      const end = range[1] && range[2] ? Math.min(Number(range[2]), st.size - 1) : st.size - 1;
      if (start > end || start >= st.size) { res.writeHead(416, { "content-range": `bytes */${st.size}` }); return res.end(); }
      res.writeHead(206, { ...headers, "accept-ranges": "bytes", "content-range": `bytes ${start}-${end}/${st.size}`, "content-length": end - start + 1 });
      if (req.method === "HEAD") return res.end();
      return fs.createReadStream(file, { start, end }).pipe(res);
    }
    res.writeHead(200, { ...headers, "accept-ranges": "bytes", "content-length": st.size });
    if (req.method === "HEAD") return res.end();
    fs.createReadStream(file).pipe(res);
  });
}

function serveStatic(req, res, url) {
  if (req.method !== "GET" && req.method !== "HEAD") { res.writeHead(405); return res.end(); }
  let rel;
  try { rel = decodeURIComponent(url.pathname).replace(/^\/+/, ""); } catch { res.writeHead(400); return res.end(); }
  if (!rel) rel = "index.html";
  if (rel === "admin") rel = "admin.html";
  if (rel.startsWith("uploads/")) {
    const file = path.resolve(UPLOAD_DIR, rel.slice("uploads/".length));
    if (!file.startsWith(UPLOAD_DIR + path.sep)) { res.writeHead(404); return res.end("Not found"); }
    // File người dùng tải lên: HTML chạy trong sandbox để không đụng được phiên đăng nhập
    return sendFile(req, res, file, { "content-security-policy": "sandbox allow-scripts" });
  }
  const file = path.resolve(ROOT, rel);
  if (!file.startsWith(ROOT + path.sep) || hidden(path.relative(ROOT, file).split(path.sep).join("/"))) { res.writeHead(404); return res.end("Not found"); }
  sendFile(req, res, file);
}

http.createServer((req, res) => {
  const url = new URL(req.url, "http://localhost");
  if (url.pathname.startsWith("/api/")) handleApi(req, res);
  else serveStatic(req, res, url);
}).listen(PORT, () => {
  const n = db.prepare("SELECT COUNT(*) AS n FROM cars").get().n;
  console.log(`CTX điều phối: http://localhost:${PORT}  (DB ${path.join(DATA_DIR, "ctx.db")}, ${n} xe)`);
});
