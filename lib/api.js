/**
 * API của hệ thống:
 *   GET  /api/public                    toàn bộ dữ liệu cho trang xem (không cần đăng nhập)
 *   POST /api/auth/login | /api/auth/logout,  GET /api/auth/me
 *   GET  /api/admin/schema               mô tả các bảng để admin.html dựng form
 *   GET|POST /api/admin/:entity,  PUT|DELETE /api/admin/:entity/:id     (cần đăng nhập; users chỉ admin)
 *   POST /api/admin/upload?name=…        tải ảnh/video (body là file thô) → data/uploads/
 *   GET  /api/admin/audit?entity=&limit= nhật ký thay đổi
 *   /api/gps/*                           xem lib/gps.js
 * Ghi dữ liệu chỉ nhận JSON + cookie phiên SameSite=Lax nên form của trang khác không gửi thay được.
 */
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const { ENTITIES, hashPassword, verifyPassword, cascadeCarDates, quoteWithTotals, ISO_DATE, tx } = require("./db");
const { handleGps } = require("./gps");

const SESSION_DAYS = 7;
const MAX_JSON = 1_000_000;
const MAX_UPLOAD = 200 * 1024 * 1024;
const UPLOAD_EXT = new Set([".jpg", ".jpeg", ".png", ".webp", ".gif", ".mp4", ".webm", ".mov", ".pdf", ".html"]);

const httpError = (status, message) => Object.assign(new Error(message), { status });
const json = (res, status, body, headers = {}) => {
  res.writeHead(status, { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...headers });
  res.end(JSON.stringify(body));
};

function readBody(req, limit) {
  return new Promise((resolve, reject) => {
    const chunks = []; let size = 0;
    req.on("data", (c) => { size += c.length; if (size > limit) { reject(httpError(413, "Dữ liệu quá lớn")); req.destroy(); } else chunks.push(c); });
    req.on("end", () => resolve(Buffer.concat(chunks)));
    req.on("error", reject);
  });
}
async function readJson(req) {
  if (!String(req.headers["content-type"] || "").includes("application/json")) throw httpError(415, "Cần gửi JSON");
  try { return JSON.parse((await readBody(req, MAX_JSON)).toString("utf8") || "null"); } catch (e) { throw e.status ? e : httpError(400, "JSON không hợp lệ"); }
}
const cookies = (req) => Object.fromEntries(String(req.headers.cookie || "").split(";").map((c) => c.trim().split("=")).filter((p) => p[0]).map(([k, ...v]) => [k, decodeURIComponent(v.join("="))]));

function createApi({ db, uploadDir }) {
  fs.mkdirSync(uploadDir, { recursive: true });

  // ---- Phiên đăng nhập ------------------------------------------------------------------------------------------
  function currentUser(req) {
    const token = cookies(req).ctx_session;
    if (!token) return null;
    const row = db.prepare("SELECT u.id, u.username, u.full_name, u.role, s.expires_at FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token = ?").get(token);
    if (!row || row.expires_at < Date.now()) return null;
    return { id: row.id, username: row.username, full_name: row.full_name, role: row.role };
  }
  const requireUser = (req) => { const u = currentUser(req); if (!u) throw httpError(401, "Cần đăng nhập"); return u; };
  const secureFlag = (req) => (req.headers["x-forwarded-proto"] === "https" ? "; Secure" : "");

  // ---- Nhật ký ---------------------------------------------------------------------------------------------------
  const logStmt = db.prepare("INSERT INTO audit_log (at, username, entity, entity_id, action, before_json, after_json) VALUES (?, ?, ?, ?, ?, ?, ?)");
  const strip = (row) => { if (!row) return null; const { pass_hash, ...rest } = row; return JSON.stringify(rest); };
  const audit = (user, entity, id, action, before, after) => logStmt.run(new Date().toISOString(), user.username, entity, String(id), action, strip(before), strip(after));

  // ---- Dữ liệu cho trang xem ---------------------------------------------------------------------------------------
  function publicData() {
    const all = (sql) => db.prepare(sql).all();
    const settings = Object.fromEntries(all("SELECT key, value FROM settings").map((r) => [r.key, r.value]));
    const info = {};
    for (const r of all("SELECT section, label, body FROM info_items ORDER BY sort, id")) (info[r.section] ||= []).push({ label: r.label, body: r.body });
    const last = db.prepare("SELECT at, username FROM audit_log ORDER BY id DESC LIMIT 1").get() || null;
    return {
      settings, info,
      quote: quoteWithTotals(all("SELECT * FROM quote_items ORDER BY sort, id"), settings.vat_rate),
      phases: all("SELECT * FROM phases ORDER BY sort, id"),
      shipments: all("SELECT * FROM shipments ORDER BY id"),
      cars: all("SELECT * FROM cars ORDER BY sort, code"),
      media: all("SELECT * FROM media ORDER BY sort, id"),
      lastUpdate: last,
    };
  }

  // ---- CRUD chung theo ENTITIES ------------------------------------------------------------------------------------
  /** Chuẩn hoá giá trị theo kiểu cột; sai kiểu → lỗi 400 có tên cột. */
  function clean(def, body, creating) {
    const out = {};
    for (const c of def.cols) {
      if (!Object.prototype.hasOwnProperty.call(body, c.name) || c.readonly || c.type === "password") continue;
      if (c.createOnly && !creating) continue;
      let v = body[c.name];
      if (v === "" && ["int", "num", "date"].includes(c.type)) v = null;
      if (v !== null && v !== undefined) {
        if (c.type === "int" || c.type === "num") {
          v = Number(v);
          if (!Number.isFinite(v) || (c.type === "int" && !Number.isInteger(v))) throw httpError(400, `${c.label}: phải là số`);
        } else if (c.type === "date") {
          v = String(v);
          if (!ISO_DATE.test(v)) throw httpError(400, `${c.label}: ngày không hợp lệ`);
        } else {
          v = String(v).slice(0, 20000);
          if (c.type === "select" && !Object.keys(c.options).includes(v)) throw httpError(400, `${c.label}: giá trị không hợp lệ`);
        }
      }
      out[c.name] = v ?? (["int", "num", "date"].includes(c.type) ? null : "");
    }
    return out;
  }

  function getEntity(name, user) {
    const def = ENTITIES[name];
    if (!def) throw httpError(404, "Không có bảng này");
    if (def.adminOnly && user.role !== "admin") throw httpError(403, "Chỉ quản trị viên");
    return def;
  }
  const selectCols = (name) => (name === "users" ? "id, username, full_name, role, created_at" : "*");
  const findRow = (name, def, id) => db.prepare(`SELECT ${selectCols(name)} FROM ${name} WHERE ${def.pk} = ?`).get(id);

  function createRow(name, def, user, body) {
    if (def.noCreate) throw httpError(405, "Không thêm được vào bảng này");
    const data = clean(def, body, true);
    if (name === "users") {
      if (!data.username) throw httpError(400, "Thiếu tên đăng nhập");
      if (!body.password || String(body.password).length < 8) throw httpError(400, "Mật khẩu tối thiểu 8 ký tự");
      data.pass_hash = hashPassword(String(body.password));
      data.created_at = new Date().toISOString();
    }
    if (def.pk !== "id" && !data[def.pk]) throw httpError(400, `Thiếu ${def.cols.find((c) => c.name === def.pk).label}`);
    const keys = Object.keys(data);
    return tx(db, () => {
      let r;
      try {
        r = db.prepare(`INSERT INTO ${name} (${keys.join(", ")}) VALUES (${keys.map(() => "?").join(", ")})`).run(...keys.map((k) => data[k]));
      } catch (e) {
        if (/UNIQUE|PRIMARY KEY/.test(e.message)) throw httpError(409, "Đã tồn tại");
        throw e;
      }
      const id = def.pk === "id" ? Number(r.lastInsertRowid) : data[def.pk];
      const row = findRow(name, def, id);
      audit(user, name, id, "create", null, row);
      return row;
    });
  }

  function updateRow(name, def, user, id, body) {
    return tx(db, () => {
      const before = findRow(name, def, id);
      if (!before) throw httpError(404, "Không tìm thấy");
      let data = clean(def, body, false);
      if (name === "cars") data = cascadeCarDates(before, data);
      if (name === "users") {
        if (body.password) {
          if (String(body.password).length < 8) throw httpError(400, "Mật khẩu tối thiểu 8 ký tự");
          data.pass_hash = hashPassword(String(body.password));
        }
        if (before.id === user.id && data.role && data.role !== "admin") throw httpError(400, "Không tự hạ quyền của chính mình");
      }
      const keys = Object.keys(data);
      if (keys.length) {
        try {
          db.prepare(`UPDATE ${name} SET ${keys.map((k) => `${k} = ?`).join(", ")} WHERE ${def.pk} = ?`).run(...keys.map((k) => data[k]), id);
        } catch (e) {
          if (/UNIQUE/.test(e.message)) throw httpError(409, "Đã tồn tại");
          throw e;
        }
      }
      const after = findRow(name, def, id);
      if (JSON.stringify(before) !== JSON.stringify(after) || data.pass_hash) audit(user, name, id, "update", before, after);
      return after;
    });
  }

  function deleteRow(name, def, user, id) {
    if (def.noDelete) throw httpError(405, "Không xoá được trong bảng này");
    return tx(db, () => {
      const before = findRow(name, def, id);
      if (!before) throw httpError(404, "Không tìm thấy");
      if (name === "users" && before.id === user.id) throw httpError(400, "Không tự xoá tài khoản của chính mình");
      if (name === "shipments" && db.prepare("SELECT 1 FROM cars WHERE shipment_id = ?").get(id)) throw httpError(409, "Lô còn xe, chuyển xe sang lô khác trước");
      db.prepare(`DELETE FROM ${name} WHERE ${def.pk} = ?`).run(id);
      audit(user, name, id, "delete", before, null);
      return { ok: true };
    });
  }

  async function upload(req, res, url, user) {
    const orig = path.basename(String(url.searchParams.get("name") || ""));
    const ext = path.extname(orig).toLowerCase();
    if (!UPLOAD_EXT.has(ext)) throw httpError(400, `Chỉ nhận: ${[...UPLOAD_EXT].join(" ")}`);
    const buf = await readBody(req, MAX_UPLOAD);
    if (!buf.length) throw httpError(400, "File rỗng");
    const base = orig.slice(0, -ext.length).normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/gi, "d").replace(/[^a-zA-Z0-9_-]+/g, "-").slice(0, 60) || "file";
    const name = `${Date.now().toString(36)}-${base}${ext}`;
    fs.writeFileSync(path.join(uploadDir, name), buf);
    audit(user, "upload", name, "create", null, { file: `uploads/${name}`, size: buf.length });
    return json(res, 200, { file: `uploads/${name}`, size: buf.length });
  }

  // ---- Router ----------------------------------------------------------------------------------------------------
  return async function handleApi(req, res) {
    const url = new URL(req.url, "http://localhost");
    const p = url.pathname;
    const m = req.method;
    try {
      if (p.startsWith("/api/gps/")) return await handleGps(req, res, url, { db, currentUser, json, readJson, httpError });

      if (p === "/api/public" && m === "GET") return json(res, 200, publicData());

      if (p === "/api/auth/login" && m === "POST") {
        const body = (await readJson(req)) || {};
        const u = db.prepare("SELECT * FROM users WHERE username = ?").get(String(body.username || "").trim());
        if (!u || !verifyPassword(String(body.password || ""), u.pass_hash)) {
          await new Promise((r) => setTimeout(r, 500)); // làm chậm dò mật khẩu
          throw httpError(401, "Sai tên đăng nhập hoặc mật khẩu");
        }
        const token = crypto.randomBytes(32).toString("base64url");
        db.prepare("DELETE FROM sessions WHERE expires_at < ?").run(Date.now());
        db.prepare("INSERT INTO sessions (token, user_id, expires_at) VALUES (?, ?, ?)").run(token, u.id, Date.now() + SESSION_DAYS * 864e5);
        return json(res, 200, { user: { id: u.id, username: u.username, full_name: u.full_name, role: u.role } },
          { "set-cookie": `ctx_session=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${SESSION_DAYS * 86400}${secureFlag(req)}` });
      }
      if (p === "/api/auth/logout" && m === "POST") {
        const token = cookies(req).ctx_session;
        if (token) db.prepare("DELETE FROM sessions WHERE token = ?").run(token);
        return json(res, 200, { ok: true }, { "set-cookie": "ctx_session=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0" });
      }
      if (p === "/api/auth/me" && m === "GET") return json(res, 200, { user: currentUser(req) });
      if (p === "/api/auth/password" && m === "POST") {
        const user = requireUser(req);
        const body = (await readJson(req)) || {};
        const row = db.prepare("SELECT pass_hash FROM users WHERE id = ?").get(user.id);
        if (!verifyPassword(String(body.old || ""), row.pass_hash)) throw httpError(400, "Mật khẩu cũ không đúng");
        if (String(body.new || "").length < 8) throw httpError(400, "Mật khẩu mới tối thiểu 8 ký tự");
        db.prepare("UPDATE users SET pass_hash = ? WHERE id = ?").run(hashPassword(String(body.new)), user.id);
        audit(user, "users", user.id, "password", null, null);
        return json(res, 200, { ok: true });
      }

      if (p.startsWith("/api/admin/")) {
        const user = requireUser(req);
        const parts = p.split("/").slice(3).map(decodeURIComponent); // [entity, id?]
        if (parts[0] === "schema" && m === "GET") {
          const visible = Object.fromEntries(Object.entries(ENTITIES).filter(([, d]) => !d.adminOnly || user.role === "admin"));
          return json(res, 200, { entities: visible, user });
        }
        if (parts[0] === "audit" && m === "GET") {
          const entity = url.searchParams.get("entity");
          const limit = Math.min(Number(url.searchParams.get("limit")) || 200, 1000);
          const rows = entity
            ? db.prepare("SELECT * FROM audit_log WHERE entity = ? ORDER BY id DESC LIMIT ?").all(entity, limit)
            : db.prepare("SELECT * FROM audit_log ORDER BY id DESC LIMIT ?").all(limit);
          return json(res, 200, { rows });
        }
        if (parts[0] === "upload" && m === "POST") return await upload(req, res, url, user);

        const name = parts[0];
        const def = getEntity(name, user);
        const id = parts[1];
        if (id === undefined && m === "GET") return json(res, 200, { rows: db.prepare(`SELECT ${selectCols(name)} FROM ${name} ORDER BY ${def.order}`).all() });
        if (id === undefined && m === "POST") return json(res, 200, createRow(name, def, user, (await readJson(req)) || {}));
        if (id !== undefined && m === "PUT") return json(res, 200, updateRow(name, def, user, def.pk === "id" ? Number(id) : id, (await readJson(req)) || {}));
        if (id !== undefined && m === "DELETE") return json(res, 200, deleteRow(name, def, user, def.pk === "id" ? Number(id) : id));
        throw httpError(405, "Phương thức không hỗ trợ");
      }
      throw httpError(404, "Không tìm thấy API");
    } catch (e) {
      if (!e.status) console.error(e);
      if (res.headersSent) return res.end();
      return json(res, e.status || 500, { error: e.status ? e.message : "Lỗi máy chủ" });
    }
  };
}

module.exports = { createApi };
