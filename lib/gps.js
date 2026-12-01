/**
 * Theo dõi GPS: vị trí KHÔNG nhận push ở đây — thiết bị Winstar đẩy về erp-csdg, CTX đọc lại qua
 * GET {CSDG_URL}/api/iot/read/devices?codes=… và /api/iot/read/track?device=… (Bearer CSDG_READ_TOKEN).
 *   GET /api/gps/config | /api/gps/devices | /api/gps/track?device=&hours=
 *   GET /api/gps/mapping            { mã thiết bị: mã xe } từ bảng gps_devices
 *   PUT /api/gps/mapping            thay cả danh sách (cần đăng nhập, ghi nhật ký)
 */
const { CSDG_URL, CSDG_READ_TOKEN, MAX_DEVICES } = require("./config");

async function csdgGet(pathname, params, httpError) {
  const url = new URL(pathname, CSDG_URL);
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
  let r;
  try {
    r = await fetch(url, { headers: { authorization: `Bearer ${CSDG_READ_TOKEN}` }, signal: AbortSignal.timeout(10_000) });
  } catch (e) {
    throw httpError(502, `Không kết nối được csdg (${e && e.name === "TimeoutError" ? "quá thời gian chờ" : e.message}).`);
  }
  if (r.status === 401) throw httpError(502, "csdg từ chối token: IOT_READ_TOKEN trong .env của csdg phải giống CSDG_READ_TOKEN của CTX.");
  if (r.status === 503) throw httpError(502, "csdg chưa bật đầu đọc: đặt IOT_READ_TOKEN trong .env của csdg rồi khởi động lại.");
  if (r.status === 404) throw httpError(502, "csdg chưa có đầu đọc /api/iot/read — cần deploy bản csdg mới có endpoint này.");
  if (!r.ok) throw httpError(502, `csdg trả lỗi HTTP ${r.status}.`);
  try { return await r.json(); } catch { throw httpError(502, "csdg trả dữ liệu không đọc được."); }
}

async function handleGps(req, res, url, { db, currentUser, json, readJson, httpError }) {
  const p = url.pathname;
  const mapping = () => Object.fromEntries(db.prepare("SELECT code, car_code FROM gps_devices ORDER BY code").all().map((r) => [r.code, r.car_code]));

  if (p === "/api/gps/config" && req.method === "GET") return json(res, 200, { sourceReady: !!(CSDG_URL && CSDG_READ_TOKEN), canEdit: !!currentUser(req), serverTime: new Date().toISOString() });

  if (p === "/api/gps/devices" && req.method === "GET") {
    const codes = Object.keys(mapping());
    const got = new Map();
    let serverTime = new Date().toISOString();
    if (codes.length) {
      const data = await csdgGet("/api/iot/read/devices", { codes: codes.join(",") }, httpError);
      if (data && data.serverTime) serverTime = data.serverTime;
      for (const d of (data && data.devices) || []) got.set(d.deviceCode, d);
    }
    const list = codes.map((deviceCode) => {
      const d = got.get(deviceCode) || {};
      return { deviceCode, pushes: d.pushes || 0, lastReceivedAt: d.lastReceivedAt || null, lastLocation: d.lastLocation || null, activeAlarms: d.activeAlarms || [] };
    }).sort((a, b) => (b.lastReceivedAt || "").localeCompare(a.lastReceivedAt || "") || a.deviceCode.localeCompare(b.deviceCode));
    return json(res, 200, { serverTime, devices: list });
  }

  if (p === "/api/gps/track" && req.method === "GET") {
    const code = url.searchParams.get("device") ?? "";
    const hours = Math.min(Math.max(Number(url.searchParams.get("hours")) || 24, 1), 24 * 30);
    if (!code || !db.prepare("SELECT 1 FROM gps_devices WHERE code = ?").get(code)) return json(res, 200, { points: [] });
    const data = await csdgGet("/api/iot/read/track", { device: code, hours: String(hours) }, httpError);
    return json(res, 200, { points: (data && data.points) || [] });
  }

  if (p === "/api/gps/mapping") {
    if (req.method === "GET") return json(res, 200, mapping());
    if (req.method === "PUT") {
      const user = currentUser(req);
      if (!user) throw httpError(401, "Cần đăng nhập để sửa danh sách thiết bị (vào trang Quản trị).");
      const body = await readJson(req);
      if (!body || typeof body !== "object" || Array.isArray(body)) throw httpError(400, "Cần object { mã thiết bị: mã xe }");
      const next = {};
      for (const [k, v] of Object.entries(body)) if (String(k).trim()) next[String(k).trim().slice(0, 64)] = String(v ?? "").trim().slice(0, 32);
      if (Object.keys(next).length > MAX_DEVICES) throw httpError(400, `Tối đa ${MAX_DEVICES} thiết bị`);
      const before = mapping();
      db.exec("BEGIN");
      try {
        db.exec("DELETE FROM gps_devices");
        const ins = db.prepare("INSERT INTO gps_devices (code, car_code) VALUES (?, ?)");
        for (const [k, v] of Object.entries(next)) ins.run(k, v);
        db.prepare("INSERT INTO audit_log (at, username, entity, entity_id, action, before_json, after_json) VALUES (?, ?, 'gps_devices', '*', 'update', ?, ?)")
          .run(new Date().toISOString(), user.username, JSON.stringify(before), JSON.stringify(next));
        db.exec("COMMIT");
      } catch (e) { db.exec("ROLLBACK"); throw e; }
      return json(res, 200, mapping());
    }
    throw httpError(405, "Phương thức không hỗ trợ");
  }
  throw httpError(404, "Không tìm thấy API");
}

module.exports = { handleGps };
