/**
 * Logic API dùng chung cho server local (server.js) và Vercel Functions (api/**).
 * Vị trí xe KHÔNG nhận push ở đây: thiết bị Winstar đã đẩy về erp-csdg, CTX đọc lại từ csdg qua đầu đọc
 * GET {CSDG_URL}/api/iot/read/devices?codes=… và /api/iot/read/track?device=… (header Authorization: Bearer <CSDG_READ_TOKEN>).
 *
 *  - GET /api/gps/config   | /api/gps/devices | /api/gps/track?device=&hours=
 *  - GET/PUT /api/gps/mapping   danh sách thiết bị theo dõi { mã thiết bị: mã xe (1.1 … 3.6, có thể rỗng) }
 * Chỉ thiết bị trong danh sách được hỏi và hiển thị; danh sách lưu ở kho (api/_lib/store.js).
 */
const { CSDG_URL, CSDG_READ_TOKEN, MAX_DEVICES } = require("./config");
const { getStore } = require("./store");

const MAX_BODY = 1_000_000;
const str = (v) => (v === null || v === undefined ? "" : String(v).trim());
const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const SCHEDULE_FIELDS = ["pickupISO", "coISO", "etaHkISO", "etaKtISO", "etaSpISO", "instStartISO", "instEndISO"];

function sanitizeCarDates(obj) {
  if (!obj || typeof obj !== "object" || Array.isArray(obj)) return null;
  const out = {};
  for (const field of SCHEDULE_FIELDS) {
    const val = str(obj[field]);
    if (val && ISO_DATE_RE.test(val)) out[field] = val;
  }
  return Object.keys(out).length ? out : null;
}

function sanitizeDatesMap(map) {
  if (!map || typeof map !== "object" || Array.isArray(map)) return null;
  const out = {};
  let count = 0;
  for (const [codeRaw, carObj] of Object.entries(map)) {
    const code = str(codeRaw).slice(0, 16);
    if (!code) continue;
    const cleaned = sanitizeCarDates(carObj);
    if (cleaned) {
      out[code] = cleaned;
      if (++count > 50) break;
    }
  }
  return out;
}

/** Lỗi có mã HTTP trả về cho trình duyệt. */
const httpError = (status, message) => Object.assign(new Error(message), { status });

// ---- HTTP helpers (chạy được với http.IncomingMessage của Node lẫn req/res của Vercel) -------------------------------
const json = (res, status, body) => {
  res.writeHead(status, { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" });
  res.end(JSON.stringify(body));
};
const reply = (res, code, msg, status = 200) => json(res, status, { code, msg, data: null });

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

// ---- Đọc từ erp-csdg ---------------------------------------------------------------------------------------------
/** GET sang csdg kèm token; mọi lỗi được đổi thành thông báo tiếng Việt nói rõ cần sửa ở đâu (trả 502 cho trình duyệt). */
async function csdgGet(pathname, params) {
  const url = new URL(pathname, CSDG_URL);
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
  let r;
  try {
    r = await fetch(url, { headers: { authorization: `Bearer ${CSDG_READ_TOKEN}` }, signal: AbortSignal.timeout(10_000) });
  } catch (e) {
    throw httpError(502, `Không kết nối được csdg (${e && e.name === "TimeoutError" ? "quá thời gian chờ" : e.message}).`);
  }
  if (r.status === 401) throw httpError(502, "csdg từ chối token: IOT_READ_TOKEN trong .env của csdg phải giống CSDG_READ_TOKEN trong api/_lib/config.js.");
  if (r.status === 503) throw httpError(502, "csdg chưa bật đầu đọc: đặt IOT_READ_TOKEN trong .env của csdg rồi khởi động lại.");
  if (r.status === 404) throw httpError(502, "csdg chưa có đầu đọc /api/iot/read — cần deploy bản csdg mới có endpoint này.");
  if (!r.ok) throw httpError(502, `csdg trả lỗi HTTP ${r.status}.`);
  try { return await r.json(); } catch { throw httpError(502, "csdg trả dữ liệu không đọc được."); }
}

async function handleApi(req, res) {
  try {
    const url = new URL(req.url, "http://localhost");
    const { pathname } = url;

    if (pathname === "/api/gps/config" && req.method === "GET") return json(res, 200, { sourceReady: !!(CSDG_URL && CSDG_READ_TOKEN), serverTime: new Date().toISOString() });

    if (pathname === "/api/gps/devices" && req.method === "GET") {
      const codes = Object.keys(await getStore().getMapping());
      const got = new Map();
      let serverTime = new Date().toISOString();
      if (codes.length) {
        const data = await csdgGet("/api/iot/read/devices", { codes: codes.join(",") });
        if (data && data.serverTime) serverTime = data.serverTime;
        for (const d of (data && data.devices) || []) got.set(d.deviceCode, d);
      }
      // Thiết bị chưa có dữ liệu bên csdg vẫn có một dòng (không vị trí)
      const list = codes.map((deviceCode) => {
        const d = got.get(deviceCode) || {};
        return { deviceCode, pushes: d.pushes || 0, lastReceivedAt: d.lastReceivedAt || null, lastLocation: d.lastLocation || null, activeAlarms: d.activeAlarms || [] };
      }).sort((a, b) => (b.lastReceivedAt || "").localeCompare(a.lastReceivedAt || "") || a.deviceCode.localeCompare(b.deviceCode));
      return json(res, 200, { serverTime, devices: list });
    }

    if (pathname === "/api/gps/track" && req.method === "GET") {
      const code = url.searchParams.get("device") ?? "";
      const hours = Math.min(Math.max(Number(url.searchParams.get("hours")) || 24, 1), 24 * 30);
      if (!code || !(await getStore().isConfigured(code))) return json(res, 200, { points: [] }); // chỉ thiết bị đã cấu hình
      const data = await csdgGet("/api/iot/read/track", { device: code, hours: String(hours) });
      return json(res, 200, { points: (data && data.points) || [] });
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

    if (pathname === "/api/schedule") {
      const store = getStore();
      if (req.method === "GET") {
        const cur = await store.getSchedule();
        return json(res, 200, cur && typeof cur === "object" ? { dates: cur.dates || {}, updatedAt: cur.updatedAt || null } : { dates: {}, updatedAt: null });
      }
      if (req.method === "PATCH") {
        const body = await readJson(req).catch(() => null);
        if (!body || typeof body !== "object" || Array.isArray(body)) return reply(res, 1, "body must be an object", 400);
        const cur = (await store.getSchedule()) || { dates: {}, updatedAt: null };
        const nextDates = { ...(cur.dates || {}) };

        if (body.code && body.fields) {
          const code = str(body.code).slice(0, 16);
          const cleaned = sanitizeCarDates(body.fields);
          if (!code || !cleaned) return reply(res, 1, "invalid car schedule fields", 400);
          nextDates[code] = { ...(nextDates[code] || {}), ...cleaned };
        } else if (body.cars && typeof body.cars === "object") {
          const patchMap = sanitizeDatesMap(body.cars);
          if (!patchMap || !Object.keys(patchMap).length) return reply(res, 1, "invalid cars schedule map", 400);
          for (const [code, fields] of Object.entries(patchMap)) {
            nextDates[code] = { ...(nextDates[code] || {}), ...fields };
          }
        } else {
          return reply(res, 1, "body must contain { code, fields } or { cars }", 400);
        }

        const payload = { dates: nextDates, updatedAt: new Date().toISOString() };
        await store.setSchedule(payload);
        return json(res, 200, payload);
      }
      if (req.method === "PUT") {
        const body = await readJson(req).catch(() => null);
        if (!body || typeof body !== "object" || Array.isArray(body)) return reply(res, 1, "body must be an object { dates }", 400);
        const cleanedMap = sanitizeDatesMap(body.dates || {});
        if (cleanedMap === null) return reply(res, 1, "invalid dates map", 400);
        const payload = { dates: cleanedMap, updatedAt: new Date().toISOString() };
        await store.setSchedule(payload);
        return json(res, 200, payload);
      }
      if (req.method === "DELETE") {
        await store.setSchedule(null);
        return json(res, 200, { dates: {}, updatedAt: null });
      }
      return reply(res, 405, "method not allowed", 405);
    }

    return reply(res, 404, "not found", 404);
  } catch (e) {
    console.error(e);
    if (res.headersSent) return;
    const status = e && e.status ? e.status : e && e.code === "NO_STORE" ? 503 : 500;
    return reply(res, status, e && e.message ? e.message : "server error", status);
  }
}

module.exports = { handleApi };
