/**
 * Logic API dùng chung cho server local (server.js) và Vercel Functions (api/**).
 *  - POST /api/iot/push/{location|alarm|fence}?appKey=…&appSecret=…  nhận dữ liệu nền tảng IoT Winstar đẩy sang
 *    (cùng định dạng với webhook erp-csdg: apps/web/app/api/iot/push/[kind]/route.ts)
 *  - GET  /api/gps/config | /api/gps/devices | /api/gps/track?device=&hours= | /api/gps/mapping
 *  - PUT  /api/gps/mapping   danh sách thiết bị cấu hình { mã thiết bị: mã xe (có thể rỗng) }
 * Chỉ thiết bị trong danh sách được lưu và hiển thị; push của thiết bị khác bị bỏ qua.
 */
const { timingSafeEqual } = require("node:crypto");
const { APP_KEY, APP_SECRET, TIME_OFFSET, MAX_DEVICES } = require("./config");
const { getStore } = require("./store");

const KINDS = ["location", "alarm", "fence"];
const MAX_BODY = 1_000_000;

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

/** Bản ghi chuẩn lưu ở kho: mọi thời gian là chuỗi ISO. */
function buildEvent(kind, payload) {
  const receivedAt = new Date();
  return { kind, deviceCode: deviceCodeOf(payload), key: eventKey(kind, payload, receivedAt), eventTime: (parseTime(payload.time) || receivedAt).toISOString(), receivedAt: receivedAt.toISOString(), payload };
}
const eventOut = (e) => (e ? { kind: e.kind, deviceCode: e.deviceCode, eventTime: e.eventTime, receivedAt: e.receivedAt, payload: e.payload } : null);

// ---- HTTP helpers (chạy được với http.IncomingMessage của Node lẫn req/res của Vercel) -------------------------------
const json = (res, status, body) => {
  res.writeHead(status, { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" });
  res.end(JSON.stringify(body));
};
const reply = (res, code, msg, status = 200) => json(res, status, { code, msg, data: null });
const same = (a, b) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));

/** Vercel đã đọc sẵn body vào req.body (object/string/Buffer); server local thì đọc từ stream. Sai định dạng → null. */
async function readJson(req) {
  let raw = req.body;
  if (raw === undefined || raw === null) {
    raw = await new Promise((resolve, reject) => {
      const chunks = []; let size = 0;
      req.on("data", (c) => { size += c.length; if (size > MAX_BODY) { reject(new Error("body too large")); req.destroy(); } else chunks.push(c); });
      req.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
      req.on("error", reject);
    });
  }
  if (Buffer.isBuffer(raw)) raw = raw.toString("utf8");
  if (typeof raw === "string") { try { return JSON.parse(raw); } catch { return null; } }
  return raw;
}

async function handleApi(req, res) {
  try {
    const url = new URL(req.url, "http://localhost");
    const { pathname } = url;

    // Webhook nền tảng Winstar
    const push = /^\/api\/iot\/push\/([a-z]+)\/?$/.exec(pathname);
    if (push) {
      if (req.method !== "POST") return reply(res, 405, "method not allowed", 405);
      if (!APP_KEY || !APP_SECRET) return reply(res, 503, "APP_KEY / APP_SECRET chưa cấu hình trong api/_lib/config.js", 503);
      if (!(same(url.searchParams.get("appKey") ?? "", APP_KEY) && same(url.searchParams.get("appSecret") ?? "", APP_SECRET))) return reply(res, 401, "unauthorized", 401);
      if (!KINDS.includes(push[1])) return reply(res, 404, "unknown push kind", 404);
      const payload = await readJson(req).catch(() => null);
      if (!payload || typeof payload !== "object" || Array.isArray(payload)) return reply(res, 1, "body must be a JSON object", 400);
      if (!deviceCodeOf(payload)) return reply(res, 1, "deviceCode/deviceno is required", 400);
      // Thiết bị chưa cấu hình hoặc bản lặp: kho bỏ qua; vẫn trả code 0 để nền tảng không thử lại
      await getStore().addEvent(buildEvent(push[1], payload));
      return reply(res, 0, "success");
    }

    if (pathname === "/api/gps/config" && req.method === "GET") return json(res, 200, { pushEnabled: !!(APP_KEY && APP_SECRET), serverTime: new Date().toISOString() });

    if (pathname === "/api/gps/devices" && req.method === "GET") {
      const store = getStore();
      const codes = Object.keys(await store.getMapping());
      // Thiết bị mới thêm chưa có bản đẩy nào vẫn có một dòng (không vị trí)
      const list = (await store.getDevices(codes)).map((d) => ({
        deviceCode: d.deviceCode, pushes: d.pushes, lastReceivedAt: d.lastReceivedAt,
        lastLocation: eventOut(d.lastLocation),
        // Cảnh báo đang báo: bản ghi mới nhất của mỗi alarmRecordId có status khác "0" (0 = đã gỡ)
        activeAlarms: d.alarms.filter((a) => str(a.payload.status) !== "0").map(eventOut),
      })).sort((a, b) => (b.lastReceivedAt || "").localeCompare(a.lastReceivedAt || "") || a.deviceCode.localeCompare(b.deviceCode));
      return json(res, 200, { serverTime: new Date().toISOString(), devices: list });
    }

    if (pathname === "/api/gps/track" && req.method === "GET") {
      const code = url.searchParams.get("device") ?? "";
      const hours = Math.min(Math.max(Number(url.searchParams.get("hours")) || 24, 1), 24 * 30);
      const store = getStore();
      const points = (await store.isConfigured(code)) ? await store.getTrack(code, Date.now() - hours * 3_600_000) : [];
      return json(res, 200, { points: points.slice(-1000).map(eventOut) });
    }

    if (pathname === "/api/gps/mapping") {
      const store = getStore();
      if (req.method === "GET") return json(res, 200, await store.getMapping());
      if (req.method === "PUT") {
        const body = await readJson(req).catch(() => null);
        if (!body || typeof body !== "object" || Array.isArray(body)) return reply(res, 1, "body must be an object { deviceCode: xeCode }", 400);
        // Khóa = mã thiết bị được cấu hình; giá trị = mã xe (có thể rỗng = chưa gán xe)
        const next = {};
        for (const [k, v] of Object.entries(body)) if (str(k)) next[str(k).slice(0, 64)] = str(v).slice(0, 32);
        if (Object.keys(next).length > MAX_DEVICES) return reply(res, 1, `tối đa ${MAX_DEVICES} thiết bị`, 400);
        await store.setMapping(next);
        return json(res, 200, next);
      }
      return reply(res, 405, "method not allowed", 405);
    }
    return reply(res, 404, "not found", 404);
  } catch (e) {
    console.error(e);
    if (res.headersSent) return;
    return reply(res, e && e.code === "NO_STORE" ? 503 : 500, e && e.message ? e.message : "server error", e && e.code === "NO_STORE" ? 503 : 500);
  }
}

module.exports = { handleApi, deviceCodeOf, str };
