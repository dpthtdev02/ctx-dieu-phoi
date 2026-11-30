#!/usr/bin/env node
/**
 * Server nhỏ (không cần cài thư viện) cho tab "Theo dõi GPS xe":
 *  - POST /api/iot/push/{location|alarm|fence}?appKey=…&appSecret=…  nhận dữ liệu nền tảng IoT Winstar đẩy sang
 *    (cùng định dạng với webhook của erp-csdg: apps/web/app/api/iot/push/[kind]/route.ts).
 *  - GET  /api/gps/devices          vị trí mới nhất của từng thiết bị
 *  - GET  /api/gps/track?device=…   đường đi của một thiết bị
 *  - GET/PUT /api/gps/mapping       danh sách thiết bị được cấu hình { mã thiết bị: mã xe (1.1 … 3.6, có thể rỗng) }.
 *    Chỉ thiết bị trong danh sách này được lưu và hiển thị; push của thiết bị khác bị bỏ qua.
 *  - còn lại: phục vụ file tĩnh (index.html, gps.js, …)
 *
 * Dữ liệu lưu ở data/iot-events.jsonl (mỗi dòng một bản đẩy) và data/device-map.json. Chạy: node server.js
 */
const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const { timingSafeEqual } = require("node:crypto");

const ROOT = __dirname;
const DATA_DIR = path.join(ROOT, "data");
const EVENTS_FILE = path.join(DATA_DIR, "iot-events.jsonl");
const MAP_FILE = path.join(DATA_DIR, "device-map.json");

// ---- Cấu hình CỐ ĐỊNH (chưa dùng .env/biến môi trường) ----------------------------------------------------------------
// appKey/appSecret tự đặt: chính là chuỗi gắn trong URL push đăng ký với Winstar
//   https://<host>/api/iot/push/location?appKey=<APP_KEY>&appSecret=<APP_SECRET>
// Khi lên Vercel sẽ chuyển các hằng này sang biến môi trường của Vercel.
const APP_KEY = "dev-3c3400b6d1d1";
const APP_SECRET = "b7fd03054b96dea6dfa1ef6d6f033e85";
const TIME_OFFSET = "+08:00"; // múi giờ của trường "time" nền tảng gửi
const PORT = Number(process.env.PORT) || 8080;
const KINDS = ["location", "alarm", "fence"];
const MAX_TRACK_POINTS = 5000; // mỗi thiết bị giữ tối đa chừng này bản vị trí trong RAM
const MAX_BODY = 1_000_000;

// ---- Logic nhận push (chuyển từ packages/server/src/iot-events.ts của erp-csdg) -----------------------------------
const str = (v) => (v === null || v === undefined ? "" : String(v).trim());
/** Push vị trí gửi `deviceno`, cảnh báo & ra/vào trạm gửi `deviceCode`. */
const deviceCodeOf = (p) => str(p.deviceCode) || str(p.deviceno);
/** `time` dạng "yyyy-MM-dd HH:mm:ss" theo múi giờ nền tảng (mặc định UTC+8). Sai định dạng → null. */
function parseTime(value) {
  const m = /^(\d{4}-\d{2}-\d{2}) (\d{2}:\d{2}:\d{2})$/.exec(str(value));
  if (!m) return null;
  const d = new Date(`${m[1]}T${m[2]}${TIME_OFFSET}`);
  return Number.isNaN(d.getTime()) ? null : d;
}
/** Khóa chống lặp khi nền tảng thử lại. */
function eventKey(kind, p, receivedAt) {
  const byTime = `${deviceCodeOf(p)}@${str(p.time) || receivedAt.toISOString()}`;
  if (kind === "alarm") return `${str(p.alarmRecordId) || byTime}:${str(p.status)}`;
  if (kind === "fence") return `${str(p.fenceRecordId) || byTime}:${str(p.type)}`;
  return `location:${byTime}`;
}

// ---- Kho dữ liệu trong RAM, nạp lại từ file lúc khởi động -------------------------------------------------------
fs.mkdirSync(DATA_DIR, { recursive: true });
const seen = new Set();
/** deviceCode -> { pushes, lastReceivedAt, track: [event…] (tăng dần theo eventTime), alarms: Map(recordKey -> event) } */
const devices = new Map();
let deviceMap = {};
try { deviceMap = JSON.parse(fs.readFileSync(MAP_FILE, "utf8")); } catch { /* chưa có */ }

function ingest(ev) {
  if (seen.has(ev.key)) return false;
  seen.add(ev.key);
  let d = devices.get(ev.deviceCode);
  if (!d) { d = { pushes: 0, lastReceivedAt: ev.receivedAt, track: [], alarms: new Map() }; devices.set(ev.deviceCode, d); }
  d.pushes++;
  if (ev.receivedAt > d.lastReceivedAt) d.lastReceivedAt = ev.receivedAt;
  if (ev.kind === "location") {
    d.track.push(ev);
    if (d.track.length > 1) d.track.sort((a, b) => a.eventTime - b.eventTime); // đẩy trễ có thể đến sai thứ tự
    if (d.track.length > MAX_TRACK_POINTS) d.track.splice(0, d.track.length - MAX_TRACK_POINTS);
  } else if (ev.kind === "alarm") {
    d.alarms.set(str(ev.payload.alarmRecordId) || ev.key, ev);
  }
  return true;
}

try {
  for (const line of fs.readFileSync(EVENTS_FILE, "utf8").split("\n")) {
    if (!line) continue;
    try { const e = JSON.parse(line); ingest({ ...e, eventTime: new Date(e.eventTime), receivedAt: new Date(e.receivedAt) }); } catch { /* bỏ dòng hỏng */ }
  }
} catch { /* chưa có file */ }
const events = fs.createWriteStream(EVENTS_FILE, { flags: "a" });

/** Thiết bị đã cấu hình trên tab GPS (device-map.json): chỉ những mã này được lưu và hiển thị. */
const configured = (code) => Object.prototype.hasOwnProperty.call(deviceMap, code);

function record(kind, payload) {
  if (!configured(deviceCodeOf(payload))) return false; // thiết bị chưa cấu hình: bỏ qua, vẫn trả code 0 cho nền tảng
  const receivedAt = new Date();
  const ev = { kind, deviceCode: deviceCodeOf(payload), key: eventKey(kind, payload, receivedAt), eventTime: parseTime(payload.time) || receivedAt, receivedAt, payload };
  if (!ingest(ev)) return false;
  events.write(JSON.stringify(ev) + "\n");
  return true;
}

// ---- HTTP -----------------------------------------------------------------------------------------------------
const json = (res, status, body) => {
  res.writeHead(status, { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" });
  res.end(JSON.stringify(body));
};
const reply = (res, code, msg, status = 200) => json(res, status, { code, msg, data: null });
const same = (a, b) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = []; let size = 0;
    req.on("data", (c) => { size += c.length; if (size > MAX_BODY) { reject(new Error("body too large")); req.destroy(); } else chunks.push(c); });
    req.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
    req.on("error", reject);
  });
}

const eventOut = (e) => (e ? { kind: e.kind, deviceCode: e.deviceCode, eventTime: e.eventTime.toISOString(), receivedAt: e.receivedAt.toISOString(), payload: e.payload } : null);

async function handleApi(req, res, url) {
  const { pathname } = url;

  // Webhook nền tảng Winstar
  const push = /^\/api\/iot\/push\/([a-z]+)$/.exec(pathname);
  if (push) {
    if (req.method !== "POST") return reply(res, 405, "method not allowed", 405);
    if (!APP_KEY || !APP_SECRET) return reply(res, 503, "APP_KEY / APP_SECRET chưa cấu hình trong server.js", 503);
    if (!(same(url.searchParams.get("appKey") ?? "", APP_KEY) && same(url.searchParams.get("appSecret") ?? "", APP_SECRET))) return reply(res, 401, "unauthorized", 401);
    if (!KINDS.includes(push[1])) return reply(res, 404, "unknown push kind", 404);
    let payload = null;
    try { payload = JSON.parse(await readBody(req)); } catch { /* rơi xuống kiểm tra bên dưới */ }
    if (!payload || typeof payload !== "object" || Array.isArray(payload)) return reply(res, 1, "body must be a JSON object", 400);
    if (!deviceCodeOf(payload)) return reply(res, 1, "deviceCode/deviceno is required", 400);
    record(push[1], payload); // bản lặp vẫn trả code 0 để nền tảng không thử lại
    return reply(res, 0, "success");
  }

  if (pathname === "/api/gps/config" && req.method === "GET") return json(res, 200, { pushEnabled: !!(APP_KEY && APP_SECRET), serverTime: new Date().toISOString() });

  if (pathname === "/api/gps/devices" && req.method === "GET") {
    // Chỉ thiết bị đã cấu hình; thiết bị mới thêm chưa có bản đẩy nào vẫn có một dòng (không vị trí)
    const list = Object.keys(deviceMap).map((deviceCode) => {
      const d = devices.get(deviceCode);
      return {
        deviceCode, pushes: d ? d.pushes : 0, lastReceivedAt: d ? d.lastReceivedAt.toISOString() : null,
        lastLocation: eventOut(d ? d.track[d.track.length - 1] ?? null : null),
        // Cảnh báo đang báo: bản ghi mới nhất của mỗi alarmRecordId có status khác "0" (0 = đã gỡ)
        activeAlarms: d ? [...d.alarms.values()].filter((a) => str(a.payload.status) !== "0").map(eventOut) : [],
      };
    }).sort((a, b) => (b.lastReceivedAt || "").localeCompare(a.lastReceivedAt || "") || a.deviceCode.localeCompare(b.deviceCode));
    return json(res, 200, { serverTime: new Date().toISOString(), devices: list });
  }

  if (pathname === "/api/gps/track" && req.method === "GET") {
    const code = url.searchParams.get("device") ?? "";
    const d = configured(code) ? devices.get(code) : undefined;
    const hours = Math.min(Math.max(Number(url.searchParams.get("hours")) || 24, 1), 24 * 30);
    const since = Date.now() - hours * 3_600_000;
    const points = (d?.track ?? []).filter((e) => e.eventTime.getTime() >= since).slice(-1000);
    return json(res, 200, { points: points.map(eventOut) });
  }

  if (pathname === "/api/gps/mapping") {
    if (req.method === "GET") return json(res, 200, deviceMap);
    if (req.method === "PUT") {
      let body = null;
      try { body = JSON.parse(await readBody(req)); } catch { /* xử lý dưới */ }
      if (!body || typeof body !== "object" || Array.isArray(body)) return reply(res, 1, "body must be an object { deviceCode: xeCode }", 400);
      // Khóa = mã thiết bị được cấu hình; giá trị = mã xe (có thể rỗng = chưa gán xe)
      const next = {};
      for (const [k, v] of Object.entries(body)) if (str(k)) next[str(k).slice(0, 64)] = str(v).slice(0, 32);
      deviceMap = next;
      fs.writeFileSync(MAP_FILE, JSON.stringify(deviceMap, null, 2));
      return json(res, 200, deviceMap);
    }
  }
  return reply(res, 404, "not found", 404);
}

const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".json": "application/json", ".png": "image/png", ".jpg": "image/jpeg", ".svg": "image/svg+xml", ".pdf": "application/pdf", ".md": "text/markdown; charset=utf-8", ".csv": "text/csv; charset=utf-8" };
/** File không được phục vụ công khai: mã nguồn server, dữ liệu GPS, thư mục ẩn. */
const hidden = (rel) => rel.split("/").some((s) => s.startsWith(".")) || rel === "server.js" || rel.startsWith("data/") || rel === "package.json";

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
  if (url.pathname.startsWith("/api/")) {
    handleApi(req, res, url).catch((e) => { console.error(e); if (!res.headersSent) reply(res, 500, "server error", 500); });
  } else serveStatic(req, res, url);
}).listen(PORT, () => {
  console.log(`CTX điều phối: http://localhost:${PORT}  (${Object.keys(deviceMap).length} thiết bị cấu hình, webhook ${APP_KEY && APP_SECRET ? "đang bật" : "CHƯA cấu hình APP_KEY/APP_SECRET"})`);
});
