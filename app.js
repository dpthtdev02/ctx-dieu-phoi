/**
 * Trang xem: mọi nội dung lấy từ /api/public (DB). Ai cũng xem được; người đã đăng nhập (admin.html)
 * sửa được ngày ngay trên bảng xe — lưu qua /api/admin/cars/:code, công thức nhảy ngày chạy ở server.
 */
(function () {
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  /** Văn bản từ DB: escape HTML, **đậm**, xuống dòng. */
  const rich = (s) => esc(s).replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>").replace(/\n/g, "<br>");
  const money = (n) => (n === null || n === undefined || n === "" ? "" : Math.round(Number(n)).toLocaleString("vi-VN"));
  const vnDate = (iso) => (iso ? iso.split("-").reverse().join("/") : "");
  const fileUrl = (f) => encodeURI(f || "");

  const DATE_COLS = [["pickup", "Pick up"], ["co", "CO"], ["eta_hk", "ETA Hà Khẩu"], ["eta_kt", "ETA Kim Thành"], ["eta_sp", "ETA Sapa"], ["inst_start", "Bắt đầu lắp"], ["inst_end", "Hoàn thành lắp"]];
  const HIGHLIGHT = new Set(["eta_sp", "inst_end"]);

  const state = { data: null, user: null, shipment: "ALL" };

  function setText(id, v) { const el = $(id); if (el) el.textContent = v ?? ""; }
  function setLink(id, href) { const el = $(id); if (!el) return; if (href) { el.href = fileUrl(href); el.hidden = false; } else el.hidden = true; }

  function renderHeader(s) {
    setText("siteTitle", s.title); setText("siteBadge", s.title_badge); setText("siteSubtitle", s.subtitle);
    if (s.title) document.title = `${s.title} | Kỳ Tốc Logistics`;
    setLink("linkQuotePdf", s.quote_pdf); setLink("linkQuotePdf2", s.quote_pdf); setLink("linkDiagramSummary", s.diagram_summary);
  }

  function renderTab1(d) {
    const s = d.settings, q = d.quote;
    setText("kpiTotal", money(q.total)); setText("kpiSubtotal", `${money(q.subtotal)} VNĐ`); setText("kpiVat", `${money(q.vat)} VNĐ`); setText("kpiVatRate", q.vatRate);
    setText("kpiPackages", s.kpi_packages); setText("kpiVolume", s.kpi_volume); setText("kpiTrucks", s.kpi_trucks);
    setText("kpiDuration", s.kpi_duration); setText("kpiDurationNote", s.kpi_duration_note);
    $("kpiDurationSub").innerHTML = rich(s.kpi_duration_sub);

    $("projectInfoBody").innerHTML = (d.info.project_info || []).map((r) => `<tr>
      <td style="width: 300px; font-weight: 700; color: var(--slate-900); background: var(--slate-50);">${esc(r.label)}</td><td>${rich(r.body)}</td></tr>`).join("");

    const rows = q.rows.map((r) => {
      const sub = Number(r.level) === 1;
      const neg = r.total !== null && r.total < 0;
      return `<tr${!sub && q.rows.some((x) => Number(x.level) === 1 && String(x.stt).startsWith(`${r.stt}.`)) ? ' style="background: var(--slate-50);"' : ""}>
        <td style="text-align: center; ${sub ? "color: var(--slate-500);" : "font-weight: 700;"}">${esc(r.stt)}</td>
        <td${sub ? ' style="padding-left: 24px;"' : ""}>${rich(r.name)}</td>
        <td style="text-align: center;">${r.qty ? `<span class="car-code">${esc(r.qty)}</span>` : ""}</td>
        <td style="text-align: center;">${esc(r.unit)}</td>
        <td style="text-align: right;" class="price-tag">${money(r.unit_price)}</td>
        <td style="text-align: right;${neg ? " color: var(--emerald-600);" : ""}" class="price-tag">${money(r.total)}</td>
        <td>${rich(r.note)}</td></tr>`;
    });
    const totalRow = (label, val, style) => `<tr${style.bg ? ` style="background: ${style.bg};"` : ""}>
      <td colspan="5" style="text-align: right; font-weight: 800; color: ${style.color}; font-size: 0.92rem;">${label}</td>
      <td style="text-align: right; font-weight: 800; color: ${style.color}; font-size: 0.98rem;" class="price-tag">${money(val)}</td><td></td></tr>`;
    rows.push(totalRow("Tổng chi phí", q.subtotal, { bg: "var(--slate-50)", color: "var(--slate-900)" }));
    rows.push(totalRow(`VAT (${q.vatRate}%)`, q.vat, { color: "var(--slate-700)" }));
    rows.push(totalRow("Tổng cộng", q.total, { bg: "var(--primary-orange-light)", color: "var(--primary-orange)" }));
    $("quoteBody").innerHTML = rows.join("");

    const list = (items) => (items || []).map((r, i) => `<li><strong>${i + 1}.</strong> ${rich(r.body)}</li>`).join("");
    $("notesList").innerHTML = list(d.info.notes);
    $("requestsList").innerHTML = list(d.info.requests);
  }

  function renderTab2(d) {
    const s = d.settings;
    setText("ganttTitle", s.gantt_title); setText("ganttRange", s.gantt_range);
    $("ganttRows").innerHTML = d.phases.map((p) => {
      const neutral = p.style === "neutral";
      const badgeAttr = neutral ? 'class="badge-shipment" style="background:#F1F5F9; color:#334155; border:1px solid #CBD5E1;"' : `class="badge-shipment badge-${esc(p.style)}"`;
      const fillAttr = `class="gantt-bar-fill${neutral ? "" : ` fill-${esc(p.style)}`}" style="left: ${Number(p.bar_left) || 0}%; width: ${Number(p.bar_width) || 0}%;${neutral ? " background: linear-gradient(90deg, #64748B, #475569);" : ""}"`;
      return `<div class="gantt-bar-item" style="grid-template-columns: 340px 1fr 220px;">
        <div><span ${badgeAttr}>${esc(p.label)}</span> <span style="font-size:0.73rem; color:var(--slate-600);">${esc(p.meta)}</span></div>
        <div class="gantt-bar-track"><div ${fillAttr}>${esc(p.bar_text)}</div></div>
        <div style="font-family:'JetBrains Mono', monospace; font-size:0.73rem; text-align:right; color:var(--slate-600);">${esc(p.right_text)}</div>
      </div>`;
    }).join("");

    const li = (items) => (items || []).map((r) => `<li>${rich(r.body)}</li>`).join("");
    $("logicProject").innerHTML = li(d.info.logic_project);
    $("logicInstall").innerHTML = li(d.info.logic_install);
    $("logicGov").innerHTML = li(d.info.logic_gov);
    $("logicConclusion").innerHTML = rich(s.logic_conclusion);
    $("logicConclusionBox").hidden = !s.logic_conclusion;

    const n = d.cars.length;
    setText("carCountTitle", n); setText("carCountAll", n); setText("carCountTop", n);
    const counts = (id) => d.cars.filter((c) => String(c.shipment_id) === String(id)).length;
    $("shipmentFilters").innerHTML = [`<button class="btn ${state.shipment === "ALL" ? "btn-primary" : "btn-outline"}" data-ship="ALL" style="padding:5px 12px; font-size:0.75rem;">Tất cả (${n} xe)</button>`]
      .concat(d.shipments.map((sh) => `<button class="btn ${state.shipment === String(sh.id) ? "btn-primary" : "btn-outline"}" data-ship="${sh.id}" style="padding:5px 12px; font-size:0.75rem;">${esc(sh.name)}${sh.description ? `: ${esc(sh.description)}` : ""} (${counts(sh.id)} xe)</button>`)).join("");
    $("shipmentFilters").querySelectorAll("button").forEach((b) => b.addEventListener("click", () => { state.shipment = b.dataset.ship; renderTab2(state.data); }));

    // Ghi chú cuối bảng: khoảng lắp đặt mỗi lô tính từ dữ liệu xe
    $("table-summary-note").innerHTML = "* Kế hoạch điều phối chi tiết: " + d.shipments.map((sh) => {
      const cs = d.cars.filter((c) => String(c.shipment_id) === String(sh.id));
      if (!cs.length) return "";
      const starts = cs.map((c) => c.inst_start).filter(Boolean).sort(), ends = cs.map((c) => c.inst_end).filter(Boolean).sort();
      return `<strong>${esc(sh.name)} (${cs.length} xe: ${esc(cs.map((c) => c.code).join(", "))})</strong> lắp đặt <strong>${vnDate(starts[0])} – ${vnDate(ends[ends.length - 1])}</strong>`;
    }).filter(Boolean).join(" • ");
    renderCars();
  }

  function dateCell(car, col) {
    const v = car[col], hl = HIGHLIGHT.has(col) ? " is-highlight" : "";
    if (!state.user) return `<span class="readonly-date${hl}">${vnDate(v)}</span>`;
    const cls = col === "pickup" ? "yellow-date-cell" : `editable-date-cell${hl}`;
    const disp = col === "pickup" ? "yellow-date-display" : "editable-date-display";
    return `<label class="${cls}" title="Sửa ${esc(col)} xe ${esc(car.code)}"><span class="${disp}">${vnDate(v) || "—"}</span>
      <input type="date" class="yellow-date-input" value="${esc(v || "")}" data-code="${esc(car.code)}" data-col="${col}"></label>`;
  }

  function renderCars() {
    const d = state.data; if (!d) return;
    const q = ($("searchInput").value || "").trim().toLowerCase();
    const shipName = Object.fromEntries(d.shipments.map((s) => [String(s.id), s.name]));
    const cars = d.cars.filter((c) => (state.shipment === "ALL" || String(c.shipment_id) === state.shipment)
      && (!q || [c.code, c.item, c.pol, shipName[String(c.shipment_id)]].some((x) => String(x || "").toLowerCase().includes(q))));
    setText("filter-count", cars.length);
    $("tableBody").innerHTML = cars.map((c) => {
      const diagram = c.diagram
        ? `<button class="btn-diagram" data-diagram="${esc(c.diagram)}" data-title="${esc(`${c.code} - ${c.item} (13m7 rào)`)}">Xem 3D/2D</button>`
        : `<span style="font-size:0.7rem; color:var(--slate-400); font-style:italic;">-</span>`;
      return `<tr>
        <td><span class="badge-shipment badge-s${Number(c.shipment_id) === 1 ? 1 : 2}" style="white-space:nowrap;">${esc(shipName[String(c.shipment_id)] || `Lô ${c.shipment_id ?? "?"}`)}</span></td>
        <td style="text-align:center;"><span class="car-code">${esc(c.code)}</span></td>
        <td style="font-weight:600; color:var(--slate-800);">${esc(c.item)}${c.note ? `<div style="font-size:0.72rem; font-weight:400; color:var(--slate-500);">${rich(c.note)}</div>` : ""}</td>
        <td style="white-space:nowrap;">${esc(c.pol)}</td>
        <td style="white-space:nowrap;">${esc(c.pod)}</td>
        ${DATE_COLS.map(([col]) => `<td>${dateCell(c, col)}</td>`).join("")}
        <td style="text-align:center;">${diagram}</td></tr>`;
    }).join("");
  }

  async function saveDate(code, col, value) {
    if (!value) return;
    setText("saveStatus", `Đang lưu xe ${code}…`);
    try {
      const r = await fetch(`/api/admin/cars/${encodeURIComponent(code)}`, { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ [col]: value }) });
      const body = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(body.error || `HTTP ${r.status}`);
      const i = state.data.cars.findIndex((c) => c.code === code);
      if (i >= 0) state.data.cars[i] = body;
      renderTab2(state.data);
      setText("saveStatus", `✔ Đã lưu xe ${code} lúc ${new Date().toLocaleTimeString("vi-VN")}`);
    } catch (e) {
      setText("saveStatus", `⚠ Không lưu được: ${e.message}`);
      renderCars();
    }
  }

  function renderMedia(d) {
    const imgs = d.media.filter((m) => m.kind === "image").length, vids = d.media.length - imgs;
    setText("mediaTitle", `HỒ SƠ MEDIA KHẢO SÁT HIỆN TRƯỜNG THỰC TẾ (${imgs} ẢNH + ${vids} VIDEO)`);
    setText("mediaBadge", d.settings.media_badge);
    $("mediaGrid").innerHTML = d.media.map((m) => `<div class="media-card">
      <div class="media-thumb-box"${m.kind === "image" ? ` data-zoom="${esc(m.file)}" data-title="${esc(m.title)}"` : ""}>
        ${m.kind === "video" ? `<video src="${esc(fileUrl(m.file))}" controls preload="metadata"></video>` : `<img src="${esc(fileUrl(m.file))}" alt="${esc(m.title)}" loading="lazy">`}
        <span class="media-type-pill">${esc(m.tag)}</span>
      </div>
      <div class="media-card-body"><div class="media-card-title">${esc(m.title)}</div><div class="media-card-desc">${rich(m.caption)}</div></div>
    </div>`).join("");
  }

  // ---- Modal (bản vẽ, ảnh) ---------------------------------------------------------------------------------------
  function openMediaModal(type, src, title) {
    $("modalTitle").textContent = title;
    const url = fileUrl(src);
    $("modalExternalLink").href = url;
    $("modalBodyContainer").innerHTML = type === "iframe"
      ? `<iframe src="${esc(url)}" style="width:100%; height:100%; border:none;"></iframe>`
      : `<img src="${esc(url)}" alt="${esc(title)}" style="max-width:100%; max-height:80vh; border-radius:8px; display:block; margin:auto;">`;
    $("commonModal").classList.add("active");
    document.body.style.overflow = "hidden";
  }
  function closeCommonModal() {
    $("commonModal").classList.remove("active");
    $("modalBodyContainer").innerHTML = "";
    document.body.style.overflow = "";
  }
  window.closeCommonModal = closeCommonModal;
  window.handleModalOverlayClick = (e) => { if (e.target.id === "commonModal") closeCommonModal(); };
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") closeCommonModal(); });

  window.switchMainTab = function (tabId, btn) {
    document.querySelectorAll(".main-tab-item").forEach((b) => b.classList.remove("active"));
    document.querySelectorAll(".tab-pane").forEach((p) => p.classList.remove("active"));
    btn.classList.add("active");
    $(tabId)?.classList.add("active");
    if (window.GPS) { tabId === "tab5" ? GPS.onShow() : GPS.onHide(); }
  };

  document.addEventListener("click", (e) => {
    const dg = e.target.closest("[data-diagram]");
    if (dg) return openMediaModal("iframe", dg.dataset.diagram, dg.dataset.title);
    const z = e.target.closest("[data-zoom]");
    if (z) openMediaModal("image", z.dataset.zoom, z.dataset.title);
  });
  document.addEventListener("change", (e) => {
    const inp = e.target.closest("input[data-col]");
    if (inp) saveDate(inp.dataset.code, inp.dataset.col, inp.value);
  });
  document.addEventListener("click", (e) => { const inp = e.target.closest("input[data-col]"); if (inp && inp.showPicker) try { inp.showPicker(); } catch { /* trình duyệt cũ */ } });

  function exportCSV() {
    const d = state.data; if (!d) return;
    const shipName = Object.fromEntries(d.shipments.map((s) => [String(s.id), s.name]));
    const q = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const head = ["Shipment", "STT xe", "Mặt hàng", "POL", "POD", ...DATE_COLS.map((c) => c[1]), "Bản vẽ"];
    const lines = d.cars.map((c) => [shipName[String(c.shipment_id)], c.code, c.item, c.pol, c.pod, ...DATE_COLS.map(([k]) => vnDate(c[k])), c.diagram].map(q).join(","));
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob(["﻿" + [head.map(q).join(","), ...lines].join("\n")], { type: "text/csv;charset=utf-8" }));
    a.download = "Ke_Hoach_Dieu_Phoi_CTX.csv";
    a.click();
  }

  async function load() {
    try {
      const [pub, me] = await Promise.all([fetch("/api/public", { cache: "no-store" }).then((r) => r.json()), fetch("/api/auth/me").then((r) => r.json()).catch(() => ({}))]);
      state.data = pub; state.user = me.user || null;
      // gps.js đọc danh sách xe từ biến này để gán thiết bị
      window.baseCarsMeta = pub.cars.map((c) => ({ code: c.code, item: c.item }));
      renderHeader(pub.settings); renderTab1(pub); renderTab2(pub); renderMedia(pub);
      $("editHint").hidden = !state.user;
      $("linkAdmin").textContent = state.user ? `🔐 Quản trị (${state.user.username})` : "🔐 Đăng nhập";
      if (pub.lastUpdate) setText("lastUpdate", `Dữ liệu cập nhật lần cuối: ${new Date(pub.lastUpdate.at).toLocaleString("vi-VN")} bởi ${pub.lastUpdate.username}`);
    } catch (e) {
      document.querySelector(".main-container").insertAdjacentHTML("afterbegin", `<div class="app-error">Không tải được dữ liệu từ máy chủ: ${esc(e.message)}</div>`);
    }
  }

  window.App = { renderCars, exportCSV, reload: load };
  load();
})();
