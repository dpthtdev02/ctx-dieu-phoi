/**
 * CSDL SQLite (node:sqlite có sẵn trong Node ≥ 22.13, không cần cài gói) ở data/ctx.db.
 * ENTITIES mô tả các bảng dữ liệu nghiệp vụ: API quản trị và form ở admin.html đều sinh ra từ đây,
 * thêm cột = thêm 1 dòng ở ENTITIES + 1 dòng ALTER trong MIGRATIONS.
 */
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const { DatabaseSync } = require("node:sqlite");
const seed = require("./seed");

/** type: text | textarea | int | num | date | select(options) | file. list: hiện ở bảng danh sách. */
const ENTITIES = {
  settings: {
    title: "Cấu hình & KPI", pk: "key", order: "sort, key", noCreate: true, noDelete: true,
    cols: [
      { name: "key", label: "Mã", type: "text", readonly: true, list: true },
      { name: "label", label: "Mô tả", type: "text", readonly: true, list: true },
      { name: "value", label: "Giá trị", type: "textarea", list: true },
    ],
  },
  info_items: {
    title: "Thông tin & ghi chú", pk: "id", order: "section, sort, id",
    cols: [
      { name: "section", label: "Mục", type: "select", list: true, options: {
        project_info: "Thông tin dự án (Tab 1)", notes: "Lưu ý (Tab 1)", requests: "Yêu cầu CĐT phối hợp (Tab 1)",
        logic_project: "Logic 1: Tiến độ dự án (Tab 2)", logic_install: "Logic 2: Tiến độ lắp đặt (Tab 2)", logic_gov: "Logic 3: Cơ quan Nhà nước (Tab 2)" } },
      { name: "sort", label: "Thứ tự", type: "int", list: true },
      { name: "label", label: "Nhãn (chỉ mục Thông tin dự án)", type: "text", list: true },
      { name: "body", label: "Nội dung", type: "textarea", list: true },
    ],
  },
  quote_items: {
    title: "Báo giá", pk: "id", order: "sort, id",
    cols: [
      { name: "sort", label: "Thứ tự", type: "int", list: true },
      { name: "stt", label: "STT", type: "text", list: true },
      { name: "level", label: "Cấp", type: "select", list: true, options: { 0: "Mục chính (cộng vào tổng)", 1: "Mục con (chỉ diễn giải)" } },
      { name: "name", label: "Hạng mục", type: "text", list: true },
      { name: "qty", label: "Số lượng (số hoặc %)", type: "text", list: true },
      { name: "unit", label: "Đơn vị", type: "text", list: true },
      { name: "unit_price", label: "Đơn giá", type: "num", list: true },
      { name: "amount", label: "Thành tiền (để trống = SL × đơn giá)", type: "num", list: true },
      { name: "note", label: "Ghi chú", type: "textarea" },
    ],
  },
  phases: {
    title: "Tiến độ (Gantt)", pk: "id", order: "sort, id",
    cols: [
      { name: "sort", label: "Thứ tự", type: "int", list: true },
      { name: "label", label: "Tên giai đoạn", type: "text", list: true },
      { name: "meta", label: "Mô tả ngắn", type: "text" },
      { name: "bar_text", label: "Chữ trên thanh", type: "textarea", list: true },
      { name: "bar_left", label: "Vị trí bắt đầu (%)", type: "num" },
      { name: "bar_width", label: "Độ dài (%)", type: "num" },
      { name: "right_text", label: "Chữ bên phải", type: "text", list: true },
      { name: "style", label: "Màu", type: "select", options: { neutral: "Xám (thủ tục)", s1: "Lô 1", s2: "Lô 2" } },
    ],
  },
  shipments: {
    title: "Lô hàng", pk: "id", order: "id",
    cols: [
      { name: "id", label: "Số lô", type: "int", list: true, createOnly: true },
      { name: "name", label: "Tên", type: "text", list: true },
      { name: "description", label: "Mô tả", type: "text", list: true },
    ],
  },
  cars: {
    title: "Xe (26 chuyến)", pk: "code", order: "sort, code",
    cols: [
      { name: "code", label: "Mã xe", type: "text", list: true, createOnly: true },
      { name: "sort", label: "Thứ tự", type: "int" },
      { name: "shipment_id", label: "Lô", type: "int", list: true },
      { name: "item", label: "Mặt hàng", type: "text", list: true },
      { name: "pol", label: "POL", type: "text", list: true },
      { name: "pod", label: "POD", type: "text" },
      { name: "pickup", label: "Pick up", type: "date", list: true },
      { name: "co", label: "Received CO", type: "date", list: true },
      { name: "eta_hk", label: "ETA Hà Khẩu", type: "date", list: true },
      { name: "eta_kt", label: "ETA Kim Thành", type: "date", list: true },
      { name: "eta_sp", label: "ETA Sapa", type: "date", list: true },
      { name: "inst_start", label: "Bắt đầu lắp đặt", type: "date", list: true },
      { name: "inst_end", label: "Hoàn thành lắp đặt", type: "date", list: true },
      { name: "diagram", label: "File bản vẽ xếp xe", type: "text" },
      { name: "note", label: "Ghi chú", type: "textarea" },
    ],
  },
  media: {
    title: "Ảnh & video khảo sát", pk: "id", order: "sort, id",
    cols: [
      { name: "sort", label: "Thứ tự", type: "int", list: true },
      { name: "kind", label: "Loại", type: "select", list: true, options: { image: "Ảnh", video: "Video" } },
      { name: "file", label: "File", type: "file", list: true },
      { name: "tag", label: "Nhãn", type: "text", list: true },
      { name: "title", label: "Tiêu đề", type: "text", list: true },
      { name: "caption", label: "Mô tả", type: "textarea" },
    ],
  },
  gps_devices: {
    title: "Thiết bị GPS", pk: "code", order: "code",
    cols: [
      { name: "code", label: "Mã thiết bị (deviceno)", type: "text", list: true, createOnly: true },
      { name: "car_code", label: "Gán cho xe", type: "text", list: true },
    ],
  },
  users: {
    title: "Người dùng", pk: "id", order: "id", adminOnly: true,
    cols: [
      { name: "username", label: "Tên đăng nhập", type: "text", list: true },
      { name: "full_name", label: "Họ tên", type: "text", list: true },
      { name: "role", label: "Quyền", type: "select", list: true, options: { editor: "Biên tập (sửa dữ liệu)", admin: "Quản trị (thêm cả người dùng)" } },
      { name: "password", label: "Mật khẩu (để trống = giữ nguyên)", type: "password" },
    ],
  },
};

const SCHEMA = `
CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, label TEXT NOT NULL DEFAULT '', value TEXT NOT NULL DEFAULT '', sort INTEGER NOT NULL DEFAULT 0);
CREATE TABLE IF NOT EXISTS info_items (id INTEGER PRIMARY KEY, section TEXT NOT NULL, sort INTEGER NOT NULL DEFAULT 0, label TEXT NOT NULL DEFAULT '', body TEXT NOT NULL DEFAULT '');
CREATE TABLE IF NOT EXISTS quote_items (id INTEGER PRIMARY KEY, sort INTEGER NOT NULL DEFAULT 0, stt TEXT NOT NULL DEFAULT '', level INTEGER NOT NULL DEFAULT 0,
  name TEXT NOT NULL DEFAULT '', qty TEXT NOT NULL DEFAULT '', unit TEXT NOT NULL DEFAULT '', unit_price REAL, amount REAL, note TEXT NOT NULL DEFAULT '');
CREATE TABLE IF NOT EXISTS phases (id INTEGER PRIMARY KEY, sort INTEGER NOT NULL DEFAULT 0, label TEXT NOT NULL DEFAULT '', meta TEXT NOT NULL DEFAULT '',
  bar_text TEXT NOT NULL DEFAULT '', bar_left REAL NOT NULL DEFAULT 0, bar_width REAL NOT NULL DEFAULT 10, right_text TEXT NOT NULL DEFAULT '', style TEXT NOT NULL DEFAULT 's1');
CREATE TABLE IF NOT EXISTS shipments (id INTEGER PRIMARY KEY, name TEXT NOT NULL DEFAULT '', description TEXT NOT NULL DEFAULT '');
CREATE TABLE IF NOT EXISTS cars (code TEXT PRIMARY KEY, sort INTEGER NOT NULL DEFAULT 0, shipment_id INTEGER REFERENCES shipments(id),
  item TEXT NOT NULL DEFAULT '', pol TEXT NOT NULL DEFAULT '', pod TEXT NOT NULL DEFAULT '',
  pickup TEXT, co TEXT, eta_hk TEXT, eta_kt TEXT, eta_sp TEXT, inst_start TEXT, inst_end TEXT,
  diagram TEXT NOT NULL DEFAULT '', note TEXT NOT NULL DEFAULT '');
CREATE TABLE IF NOT EXISTS media (id INTEGER PRIMARY KEY, sort INTEGER NOT NULL DEFAULT 0, kind TEXT NOT NULL DEFAULT 'image', file TEXT NOT NULL DEFAULT '',
  tag TEXT NOT NULL DEFAULT '', title TEXT NOT NULL DEFAULT '', caption TEXT NOT NULL DEFAULT '');
CREATE TABLE IF NOT EXISTS gps_devices (code TEXT PRIMARY KEY, car_code TEXT NOT NULL DEFAULT '');
CREATE TABLE IF NOT EXISTS users (id INTEGER PRIMARY KEY, username TEXT NOT NULL UNIQUE, full_name TEXT NOT NULL DEFAULT '', role TEXT NOT NULL DEFAULT 'editor',
  pass_hash TEXT NOT NULL, created_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS sessions (token TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, expires_at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS audit_log (id INTEGER PRIMARY KEY, at TEXT NOT NULL, username TEXT NOT NULL, entity TEXT NOT NULL, entity_id TEXT NOT NULL,
  action TEXT NOT NULL, before_json TEXT, after_json TEXT);
`;

// ---- Mật khẩu (scrypt của node:crypto) ----------------------------------------------------------------------------
function hashPassword(pw) {
  const salt = crypto.randomBytes(16);
  return `scrypt$${salt.toString("hex")}$${crypto.scryptSync(pw, salt, 32).toString("hex")}`;
}
function verifyPassword(pw, stored) {
  const [, saltHex, hashHex] = String(stored).split("$");
  if (!saltHex || !hashHex) return false;
  const got = crypto.scryptSync(String(pw), Buffer.from(saltHex, "hex"), 32);
  return crypto.timingSafeEqual(got, Buffer.from(hashHex, "hex"));
}

// ---- Ngày ---------------------------------------------------------------------------------------------------------
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
function addDays(iso, n) {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
/**
 * Công thức tự nhảy ngày (giữ đúng quy tắc của bảng cũ). `patch` là các cột người dùng gửi lên;
 * chỉ nhảy những cột người dùng KHÔNG tự nhập trong cùng lần sửa.
 *   Pick up → CO = +2, Hà Khẩu = +5 (POL Nam Kinh) / +3 (còn lại), Kim Thành = HK + 1, Sapa = KT + 1
 *   Hà Khẩu → Kim Thành = +1, Sapa = +1;   Kim Thành → Sapa = +1
 */
function cascadeCarDates(car, patch) {
  const out = { ...patch };
  const has = (k) => Object.prototype.hasOwnProperty.call(patch, k);
  const set = (k, v) => { if (!has(k)) out[k] = v; };
  const pol = String(out.pol ?? car.pol ?? "").toLowerCase();
  if (has("pickup") && out.pickup && out.pickup !== car.pickup) {
    set("co", addDays(out.pickup, 2));
    set("eta_hk", addDays(out.pickup, pol.includes("nam kinh") || pol.includes("南京") ? 5 : 3));
  }
  const hk = out.eta_hk ?? car.eta_hk;
  if (hk && out.eta_hk !== undefined && out.eta_hk !== car.eta_hk) set("eta_kt", addDays(hk, 1));
  const kt = out.eta_kt ?? car.eta_kt;
  if (kt && out.eta_kt !== undefined && out.eta_kt !== car.eta_kt) set("eta_sp", addDays(kt, 1));
  return out;
}

// ---- Báo giá: thành tiền và tổng ----------------------------------------------------------------------------------
/** "27" → 27; "0,090%" → 0.0009; "" / chữ → null */
function parseQty(q) {
  const s = String(q ?? "").trim().replace(/\s/g, "");
  if (!s) return null;
  const pct = s.endsWith("%");
  const n = Number((pct ? s.slice(0, -1) : s).replace(/\./g, "").replace(",", "."));
  if (!Number.isFinite(n)) return null;
  return pct ? n / 100 : n;
}
function quoteWithTotals(items, vatRate) {
  const rows = items.map((r) => {
    const qty = parseQty(r.qty);
    const computed = r.amount !== null && r.amount !== undefined ? r.amount : qty !== null && r.unit_price !== null && r.unit_price !== undefined ? Math.round(qty * r.unit_price) : null;
    return { ...r, total: computed };
  });
  const subtotal = rows.filter((r) => Number(r.level) === 0).reduce((s, r) => s + (r.total || 0), 0);
  const vat = Math.round((subtotal * (Number(vatRate) || 0)) / 100);
  return { rows, subtotal, vat, total: subtotal + vat, vatRate: Number(vatRate) || 0 };
}

// ---- Mở DB + seed -------------------------------------------------------------------------------------------------
function openDb(file) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const db = new DatabaseSync(file);
  db.exec("PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;");
  db.exec(SCHEMA);
  if (!db.prepare("SELECT 1 FROM settings LIMIT 1").get()) seedDb(db);
  return db;
}

function tx(db, fn) {
  db.exec("BEGIN");
  try { const r = fn(); db.exec("COMMIT"); return r; } catch (e) { db.exec("ROLLBACK"); throw e; }
}

function seedDb(db) {
  tx(db, () => {
    const ins = (sql, rows) => { const st = db.prepare(sql); rows.forEach((r) => st.run(...r)); };
    ins("INSERT INTO settings (key, label, value, sort) VALUES (?, ?, ?, ?)", seed.settings.map((r, i) => [...r, i]));
    ins("INSERT INTO info_items (section, label, body, sort) VALUES (?, ?, ?, ?)", seed.info.map((r, i) => [...r, i]));
    ins("INSERT INTO quote_items (stt, level, name, qty, unit, unit_price, amount, note, sort) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)", seed.quote.map((r, i) => [...r, i]));
    ins("INSERT INTO phases (label, meta, bar_text, bar_left, bar_width, right_text, style, sort) VALUES (?, ?, ?, ?, ?, ?, ?, ?)", seed.phases.map((r, i) => [...r, i]));
    ins("INSERT INTO shipments (id, name, description) VALUES (?, ?, ?)", seed.shipments);
    ins("INSERT INTO cars (code, shipment_id, item, pol, diagram, pickup, co, eta_hk, eta_kt, eta_sp, inst_start, inst_end, pod, sort) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
      seed.cars.map((r, i) => [...r, "Bản Mòng, Sapa", i]));
    ins("INSERT INTO media (kind, file, tag, title, caption, sort) VALUES (?, ?, ?, ?, ?, ?)",
      seed.media.map((m, i) => [m.kind, m.file, m.tag, m.title, m.caption, i]));
  });
}

/** Tạo tài khoản admin đầu tiên khi chưa có ai. Trả về mật khẩu nếu vừa tạo (để in ra log một lần). */
function ensureAdmin(db, password) {
  if (db.prepare("SELECT 1 FROM users LIMIT 1").get()) return null;
  const pw = password || crypto.randomBytes(9).toString("base64url");
  db.prepare("INSERT INTO users (username, full_name, role, pass_hash, created_at) VALUES ('admin', 'Quản trị', 'admin', ?, ?)").run(hashPassword(pw), new Date().toISOString());
  return pw;
}

module.exports = { ENTITIES, openDb, ensureAdmin, hashPassword, verifyPassword, cascadeCarDates, quoteWithTotals, parseQty, addDays, ISO_DATE, tx };
