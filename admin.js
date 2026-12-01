/**
 * Trang quản trị: đăng nhập, rồi sửa mọi bảng dữ liệu. Danh sách bảng + cột lấy từ /api/admin/schema
 * (định nghĩa ở lib/db.js ENTITIES) nên thêm cột/bảng không phải sửa file này.
 */
(function () {
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const vnDate = (iso) => (iso ? iso.split("-").reverse().join("/") : "");
  const state = { schema: null, user: null, view: null, rows: [], filter: "" };

  async function api(method, url, body, raw) {
    const opt = { method, headers: {} };
    if (raw) { opt.body = raw; }
    else if (body !== undefined) { opt.headers["content-type"] = "application/json"; opt.body = JSON.stringify(body); }
    const r = await fetch(url, opt);
    const data = await r.json().catch(() => ({}));
    if (r.status === 401 && !url.includes("/auth/")) { showLogin(); throw new Error("Phiên đăng nhập đã hết, vui lòng đăng nhập lại"); }
    if (!r.ok) throw new Error(data.error || `HTTP ${r.status}`);
    return data;
  }

  function flash(text, ok) {
    const box = document.querySelector("#main .msg");
    if (box) { box.className = `msg ${ok ? "ok" : "err"}`; box.textContent = text; box.hidden = false; if (ok) setTimeout(() => { box.hidden = true; }, 3000); }
    else alert(text);
  }

  // ---- Đăng nhập -------------------------------------------------------------------------------------------------
  function showLogin() { $("app").hidden = true; $("login").hidden = false; $("lu").focus(); }
  $("login").addEventListener("submit", async (e) => {
    e.preventDefault();
    try {
      await api("POST", "/api/auth/login", { username: $("lu").value, password: $("lp").value });
      $("lp").value = ""; $("loginErr").hidden = true;
      await start();
    } catch (err) { $("loginErr").textContent = err.message; $("loginErr").hidden = false; }
  });
  $("logout").addEventListener("click", async () => { await api("POST", "/api/auth/logout", {}).catch(() => {}); showLogin(); });

  async function start() {
    const s = await api("GET", "/api/admin/schema");
    state.schema = s.entities; state.user = s.user;
    $("who").textContent = `${s.user.full_name || s.user.username} (${s.user.role === "admin" ? "quản trị" : "biên tập"})`;
    $("navEntities").innerHTML = Object.entries(s.entities).map(([k, d]) => `<a data-view="${k}">${esc(d.title)}</a>`).join("");
    $("login").hidden = true; $("app").hidden = false;
    go(location.hash.slice(1) || "cars");
  }

  document.querySelector("nav").addEventListener("click", (e) => { const a = e.target.closest("a[data-view]"); if (a) go(a.dataset.view); });
  window.addEventListener("hashchange", () => { const v = location.hash.slice(1); if (v && v !== state.view && state.schema) go(v); });

  function go(view) {
    if (!state.schema[view] && !["audit", "password"].includes(view)) view = "cars";
    state.view = view; state.filter = "";
    history.replaceState(null, "", `#${view}`);
    document.querySelectorAll("nav a[data-view]").forEach((a) => a.classList.toggle("active", a.dataset.view === view));
    if (view === "audit") return renderAudit();
    if (view === "password") return renderPassword();
    return loadEntity(view);
  }

  // ---- Bảng dữ liệu ----------------------------------------------------------------------------------------------
  const HELP = {
    settings: "Các giá trị hiển thị chung: tiêu đề, KPI, VAT… Văn bản dùng **chữ đậm** và xuống dòng.",
    info_items: "Các dòng nội dung ở Tab 1 và phần Logic ở Tab 2. Văn bản dùng **chữ đậm** và xuống dòng.",
    quote_items: "Thành tiền để trống thì tự tính = Số lượng × Đơn giá (số lượng dạng 0,090% cũng được). Tổng, VAT, KPI tổng chi phí tự tính từ các mục chính.",
    cars: "Sửa Pick up → CO, Hà Khẩu, Kim Thành, Sapa tự nhảy (CO +2, Hà Khẩu +5 nếu POL Nam Kinh / +3 còn lại, Kim Thành +1, Sapa +1). Sửa Hà Khẩu → Kim Thành, Sapa nhảy; sửa Kim Thành → Sapa nhảy. Cột nào bạn tự nhập trong cùng lần lưu thì giữ nguyên.",
    media: "Tải ảnh/video lên ở ô File, hoặc nhập đường dẫn file có sẵn trên máy chủ.",
    gps_devices: "Mã thiết bị là deviceno Winstar gửi về erp-csdg. Chỉ thiết bị trong danh sách mới hiện trên bản đồ.",
  };

  async function loadEntity(name) {
    const def = state.schema[name];
    $("main").innerHTML = `<div class="head"><h1>${esc(def.title)}</h1><div class="tools">
      <input type="search" id="filter" placeholder="Lọc…">${def.noCreate ? "" : '<button class="btn btn-primary" id="addBtn">+ Thêm</button>'}</div></div>
      ${HELP[name] ? `<p class="help">${esc(HELP[name])}</p>` : ""}<div class="msg" hidden></div><div class="card" id="tableBox"><p class="muted" style="padding:16px">Đang tải…</p></div>`;
    $("filter").addEventListener("input", (e) => { state.filter = e.target.value.toLowerCase(); renderTable(); });
    $("addBtn")?.addEventListener("click", () => openEditor(name, null));
    try { state.rows = (await api("GET", `/api/admin/${name}`)).rows; renderTable(); }
    catch (e) { flash(e.message); }
  }

  function showValue(c, v) {
    if (v === null || v === undefined || v === "") return '<span class="muted">—</span>';
    if (c.type === "date") return esc(vnDate(v));
    if (c.type === "num") return esc(Number(v).toLocaleString("vi-VN"));
    if (c.type === "select") return esc(c.options[String(v)] ?? v);
    if (c.type === "file") return `<a href="${esc(encodeURI(v))}" target="_blank">${esc(String(v).split("/").pop())}</a>`;
    const s = String(v);
    return esc(s.length > 160 ? `${s.slice(0, 160)}…` : s);
  }

  function renderTable() {
    const name = state.view, def = state.schema[name];
    const cols = def.cols.filter((c) => c.list);
    const rows = state.rows.filter((r) => !state.filter || JSON.stringify(r).toLowerCase().includes(state.filter));
    $("tableBox").innerHTML = rows.length ? `<table><thead><tr>${cols.map((c) => `<th>${esc(c.label)}</th>`).join("")}<th></th></tr></thead><tbody>
      ${rows.map((r) => `<tr>${cols.map((c) => `<td class="${["num", "int"].includes(c.type) ? "num" : c.type === "textarea" ? "cell" : "nowrap"}">${showValue(c, r[c.name])}</td>`).join("")}
        <td class="act"><button class="btn btn-sm" data-edit="${esc(r[def.pk])}">Sửa</button>${def.noDelete ? "" : ` <button class="btn btn-sm btn-danger" data-del="${esc(r[def.pk])}">Xoá</button>`}</td></tr>`).join("")}
      </tbody></table>` : '<p class="muted" style="padding:16px">Không có dòng nào.</p>';
    $("tableBox").querySelectorAll("[data-edit]").forEach((b) => b.addEventListener("click", () => openEditor(name, state.rows.find((r) => String(r[def.pk]) === b.dataset.edit))));
    $("tableBox").querySelectorAll("[data-del]").forEach((b) => b.addEventListener("click", () => removeRow(name, b.dataset.del)));
  }

  async function removeRow(name, id) {
    if (!confirm(`Xoá dòng "${id}"? Thao tác được ghi vào nhật ký.`)) return;
    try { await api("DELETE", `/api/admin/${name}/${encodeURIComponent(id)}`); state.rows = state.rows.filter((r) => String(r[state.schema[name].pk]) !== String(id)); renderTable(); flash("Đã xoá", true); }
    catch (e) { flash(e.message); }
  }

  // ---- Form sửa / thêm -------------------------------------------------------------------------------------------
  function field(c, v, creating) {
    const id = `f_${c.name}`;
    const locked = c.readonly || (c.createOnly && !creating);
    const wide = ["textarea", "file"].includes(c.type) ? " wide" : "";
    let input;
    if (locked) input = `<input id="${id}" value="${esc(v ?? "")}" disabled>`;
    else if (c.type === "textarea") input = `<textarea id="${id}" rows="${String(v ?? "").length > 200 ? 6 : 3}">${esc(v ?? "")}</textarea>`;
    else if (c.type === "select") input = `<select id="${id}">${Object.entries(c.options).map(([k, t]) => `<option value="${esc(k)}"${String(v ?? "") === k ? " selected" : ""}>${esc(t)}</option>`).join("")}</select>`;
    else if (c.type === "date") input = `<input id="${id}" type="date" value="${esc(v ?? "")}">`;
    else if (c.type === "int" || c.type === "num") input = `<input id="${id}" type="number" step="${c.type === "int" ? 1 : "any"}" value="${esc(v ?? "")}">`;
    else if (c.type === "password") input = `<input id="${id}" type="password" autocomplete="new-password" placeholder="${creating ? "Tối thiểu 8 ký tự" : "Để trống = giữ nguyên"}">`;
    else if (c.type === "file") input = `<div class="file-row"><input id="${id}" type="text" value="${esc(v ?? "")}"><label class="btn" style="margin:0">Tải lên…<input type="file" id="${id}_up" hidden accept="image/*,video/*,.pdf,.html"></label></div>
      <div id="${id}_pv">${preview(v)}</div>`;
    else input = `<input id="${id}" value="${esc(v ?? "")}">`;
    return `<div class="${wide.trim()}"><label for="${id}">${esc(c.label)}</label>${input}</div>`;
  }
  const preview = (f) => !f ? "" : /\.(mp4|webm|mov)$/i.test(f) ? `<video class="preview" src="${esc(encodeURI(f))}" controls></video>` : /\.(jpe?g|png|webp|gif)$/i.test(f) ? `<img class="preview" src="${esc(encodeURI(f))}">` : "";

  function openEditor(name, row) {
    const def = state.schema[name], creating = !row;
    const form = $("editorForm");
    form.innerHTML = `<h3>${creating ? "Thêm" : "Sửa"} — ${esc(def.title)}${row ? ` <span class="muted">#${esc(row[def.pk])}</span>` : ""}</h3>
      <div class="msg err" id="edErr" hidden></div>
      <div class="grid">${def.cols.map((c) => field(c, row ? row[c.name] : defaultFor(name, c), creating)).join("")}</div>
      <div class="actions"><button type="button" class="btn" id="edCancel">Huỷ</button><button class="btn btn-primary" id="edSave">Lưu</button></div>`;
    def.cols.filter((c) => c.type === "file").forEach((c) => {
      $(`f_${c.name}_up`).addEventListener("change", async (e) => {
        const f = e.target.files[0]; if (!f) return;
        try {
          $(`f_${c.name}_pv`).innerHTML = '<span class="muted">Đang tải lên…</span>';
          const r = await api("POST", `/api/admin/upload?name=${encodeURIComponent(f.name)}`, undefined, f);
          $(`f_${c.name}`).value = r.file;
          $(`f_${c.name}_pv`).innerHTML = preview(r.file);
          const kind = $("f_kind"); if (kind) kind.value = f.type.startsWith("video") ? "video" : "image";
        } catch (err) { $(`f_${c.name}_pv`).innerHTML = `<span class="del">${esc(err.message)}</span>`; }
      });
    });
    $("edCancel").addEventListener("click", () => $("editor").close());
    form.onsubmit = async (e) => {
      e.preventDefault();
      const body = {};
      for (const c of def.cols) {
        const el = $(`f_${c.name}`);
        if (!el || el.disabled) continue;
        const v = el.value;
        if (c.type === "password") { if (v) body.password = v; continue; }
        if (!creating && String(v) === String(row[c.name] ?? "")) continue; // chỉ gửi cột đã đổi → công thức ngày nhảy đúng
        body[c.name] = v;
      }
      if (!creating && !Object.keys(body).length) { $("editor").close(); return; }
      try {
        $("edSave").disabled = true;
        const saved = creating ? await api("POST", `/api/admin/${name}`, body) : await api("PUT", `/api/admin/${name}/${encodeURIComponent(row[def.pk])}`, body);
        if (creating) state.rows.push(saved); else state.rows[state.rows.indexOf(row)] = saved;
        $("editor").close(); renderTable();
        flash(name === "cars" && !creating ? `Đã lưu xe ${saved.code}: Pick up ${vnDate(saved.pickup)} • CO ${vnDate(saved.co)} • HK ${vnDate(saved.eta_hk)} • KT ${vnDate(saved.eta_kt)} • Sapa ${vnDate(saved.eta_sp)}` : "Đã lưu", true);
      } catch (err) { $("edErr").textContent = err.message; $("edErr").hidden = false; $("edSave").disabled = false; }
    };
    $("editor").showModal();
  }

  function defaultFor(name, c) {
    if (c.name === "sort") return state.rows.reduce((m, r) => Math.max(m, Number(r.sort) || 0), -1) + 1;
    if (c.type === "select") return Object.keys(c.options)[0];
    if (name === "cars" && c.name === "pod") return "Bản Mòng, Sapa";
    return "";
  }

  // ---- Nhật ký ---------------------------------------------------------------------------------------------------
  const ACTION = { create: "Thêm", update: "Sửa", delete: "Xoá", password: "Đổi mật khẩu" };
  function diff(before, after) {
    const b = before ? JSON.parse(before) : {}, a = after ? JSON.parse(after) : {};
    const keys = [...new Set([...Object.keys(b), ...Object.keys(a)])].filter((k) => JSON.stringify(b[k]) !== JSON.stringify(a[k]));
    if (!before) return keys.map((k) => `<span class="add">${esc(k)}: ${esc(a[k])}</span>`).join("\n");
    if (!after) return keys.map((k) => `<span class="del">${esc(k)}: ${esc(b[k])}</span>`).join("\n");
    return keys.map((k) => `${esc(k)}: <span class="del">${esc(b[k] ?? "")}</span> → <span class="add">${esc(a[k] ?? "")}</span>`).join("\n");
  }
  async function renderAudit() {
    const titles = Object.fromEntries(Object.entries(state.schema).map(([k, d]) => [k, d.title]));
    $("main").innerHTML = `<div class="head"><h1>🕘 Nhật ký thay đổi</h1><div class="tools"><select id="auditEntity" style="width:220px"><option value="">Tất cả bảng</option>
      ${Object.entries(titles).map(([k, t]) => `<option value="${k}">${esc(t)}</option>`).join("")}</select></div></div>
      <p class="help">Mọi lần thêm/sửa/xoá đều được ghi lại: ai, lúc nào, giá trị cũ → mới.</p><div class="msg" hidden></div><div class="card" id="tableBox"></div>`;
    const load = async () => {
      try {
        const e = $("auditEntity").value;
        const { rows } = await api("GET", `/api/admin/audit?limit=300${e ? `&entity=${e}` : ""}`);
        $("tableBox").innerHTML = rows.length ? `<table><thead><tr><th>Thời gian</th><th>Người sửa</th><th>Bảng</th><th>Dòng</th><th>Thao tác</th><th>Thay đổi</th></tr></thead><tbody>
          ${rows.map((r) => `<tr><td class="num">${esc(new Date(r.at).toLocaleString("vi-VN"))}</td><td>${esc(r.username)}</td><td>${esc(titles[r.entity] || r.entity)}</td>
            <td>${esc(r.entity_id)}</td><td>${esc(ACTION[r.action] || r.action)}</td><td><pre class="diff">${diff(r.before_json, r.after_json)}</pre></td></tr>`).join("")}</tbody></table>`
          : '<p class="muted" style="padding:16px">Chưa có thay đổi nào.</p>';
      } catch (err) { flash(err.message); }
    };
    $("auditEntity").addEventListener("change", load);
    load();
  }

  function renderPassword() {
    $("main").innerHTML = `<div class="head"><h1>🔑 Đổi mật khẩu</h1></div><div class="msg" hidden></div>
      <form id="pwForm" class="card" style="max-width:380px; padding:18px">
        <div style="margin-bottom:10px"><label>Mật khẩu hiện tại</label><input type="password" id="pwOld" autocomplete="current-password" required></div>
        <div style="margin-bottom:14px"><label>Mật khẩu mới (tối thiểu 8 ký tự)</label><input type="password" id="pwNew" autocomplete="new-password" minlength="8" required></div>
        <button class="btn btn-primary">Đổi mật khẩu</button></form>`;
    $("pwForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      try { await api("POST", "/api/auth/password", { old: $("pwOld").value, new: $("pwNew").value }); e.target.reset(); flash("Đã đổi mật khẩu", true); }
      catch (err) { flash(err.message); }
    });
  }

  api("GET", "/api/auth/me").then((r) => (r.user ? start() : showLogin())).catch(showLogin);
})();
