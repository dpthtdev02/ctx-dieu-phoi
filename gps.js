/**
 * Tab "Theo dõi GPS xe" — chuyển từ màn Theo dõi container của erp-csdg
 * (apps/web/app/(app)/containers: page.tsx, ContainerMapLeaflet.tsx, setting/iot/iot-summary.tsx).
 * Dữ liệu lấy từ server.js (/api/gps/*), thiết bị Winstar đẩy vào webhook /api/iot/push/*. Tự tải lại 30 giây.
 */
(function () {
  "use strict";

  const REFRESH_MS = 30000;
  /** Chip đẩy vị trí ~20 phút/lần; quá 2 giờ không có bản mới coi là mất tín hiệu (cùng ngưỡng bên csdg). */
  const STALE_MS = 2 * 3600 * 1000;
  const LEAFLET = "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/";
  const CLUSTER = "https://cdnjs.cloudflare.com/ajax/libs/leaflet.markercluster/1.5.3/";
  const COLORS = { moving: "#10B981", still: "#2563EB", stale: "#94A3B8", none: "#CBD5E1", alarm: "#E11D48", track: "#2563EB", start: "#16A34A" };
  // Nền Esri (không cần key). Không dùng tile OSM: dữ liệu OSM gán Hoàng Sa, Trường Sa cho Trung Quốc.
  const TILES = "https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}";
  const SOVEREIGNTY = [
    { text: "Quần đảo Hoàng Sa (Việt Nam)", lat: 16.4, lng: 112.0 },
    { text: "Quần đảo Trường Sa (Việt Nam)", lat: 9.6, lng: 113.8 },
  ];
  const ALARM_LABEL = {
    "0": "Mất kết nối", "1": "Pin yếu", "2": "Dừng quá lâu", "3": "Quá tốc độ", "4": "Nhiệt độ", "5": "Độ ẩm", "6": "Rung",
    "8": "Ánh sáng", "13": "Tốc độ thấp", "17": "Nghiêng", "18": "Mở cửa bất thường", "112": "Tháo thiết bị",
  };
  const POSITIONING = { "-1": "Mất kết nối", "0": "Không định vị", "1": "GPS", "2": "Trạm BTS" };
  const GPS_STATUS = {
    "ACC:开": "ACC bật", "ACC:关": "ACC tắt", "GPS定位状态:已定位": "GPS đã định vị", "GPS定位状态:未定位": "GPS chưa định vị",
    "设备状态:静止": "đứng yên", "设备状态:运动": "đang di chuyển", "外电充电状态:充电": "đang sạc", "外电充电状态:未充电": "không sạc",
  };

  const $ = (id) => document.getElementById(id);
  const str = (v) => (v === null || v === undefined ? "" : String(v).trim());
  const num = (v) => { const n = typeof v === "number" ? v : Number(str(v)); return str(v) !== "" && Number.isFinite(n) ? n : null; };
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const fmtTime = (iso) => new Date(iso).toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh", hour12: false });
  function ago(iso, now) {
    const m = Math.max(0, Math.round((now - new Date(iso).getTime()) / 60000));
    if (m < 1) return "vừa xong";
    if (m < 60) return `${m} phút trước`;
    const h = Math.round(m / 60);
    return h < 24 ? `${h} giờ trước` : `${Math.round(h / 24)} ngày trước`;
  }

  const state = { canEdit: false, devices: [], mapping: {}, serverNow: Date.now(), offset: 0, selected: null, filter: "", hours: 24, error: "", sourceReady: true, loaded: false };
  let map = null, cluster = null, trackLayer = null, timer = null, leafletP = null, mapReady = false;
  const markers = new Map(); // deviceCode -> L.Marker

  // ---- Giải mã dữ liệu thiết bị ------------------------------------------------------------------------------
  const gpsStatusText = (v) => str(v).split(",").map((s) => s.trim()).filter(Boolean).map((s) => GPS_STATUS[s] || s).join(" · ");
  const moving = (p) => (str(p.gpsStatus).includes("设备状态:运动") ? true : str(p.gpsStatus).includes("设备状态:静止") ? false : null);

  function deviceView(d) {
    const loc = d.lastLocation;
    const p = loc ? loc.payload : {};
    const lat = num(p.lat), lng = num(p.lng);
    const now = Date.now() + state.offset;
    const last = loc ? new Date(loc.eventTime).getTime() : null;
    const stale = last === null || now - last > STALE_MS;
    const mv = moving(p);
    const kind = lat === null || lng === null ? "none" : stale ? "stale" : mv ? "moving" : "still";
    const xe = state.mapping[d.deviceCode] || "";
    return { d, p, lat, lng, kind, stale, xe, name: xe ? `Xe ${xe}` : d.deviceCode, alarms: d.activeAlarms || [],
      temp: num(p.temp), bat: num(p.batval), speed: num(p.speed), at: loc ? loc.eventTime : null };
  }
  const KIND_TEXT = { moving: "Đang chạy", still: "Đứng yên", stale: "Mất tín hiệu", none: "Chưa có vị trí" };

  function details(v) {
    const p = v.p, out = [];
    if (v.xe) out.push(["Mã thiết bị", v.d.deviceCode]);
    if (v.at) out.push(["Định vị lúc", `${fmtTime(v.at)} (${ago(v.at, Date.now() + state.offset)})`]);
    if (POSITIONING[str(p.positioningType)]) out.push(["Loại định vị", POSITIONING[str(p.positioningType)]]);
    if (gpsStatusText(p.gpsStatus)) out.push(["Trạng thái", gpsStatusText(p.gpsStatus)]);
    const temps = Object.keys(p).filter((k) => /^temp\d*$/.test(k)).map((k) => num(p[k])).filter((x) => x !== null);
    const hums = Object.keys(p).filter((k) => /^humidity\d*$/.test(k)).map((k) => num(p[k])).filter((x) => x !== null);
    if (temps.length) out.push(["Nhiệt độ", temps.map((t) => `${t}°C`).join(" / ")]);
    if (hums.length) out.push(["Độ ẩm", hums.map((h) => `${h}%`).join(" / ")]);
    if (v.bat !== null) out.push(["Pin", `${v.bat}%`]);
    if (v.speed !== null) out.push(["Tốc độ", `${v.speed} km/h`]);
    if (str(p.door)) out.push(["Cửa", str(p.door) === "1" ? "Đang mở" : "Đóng"]);
    if (str(p.dismantle) === "1") out.push(["Thiết bị", "Bị tháo"]);
    if (str(p.location)) out.push(["Vị trí", str(p.location)]);
    for (const a of v.alarms) out.push(["Cảnh báo", `${ALARM_LABEL[str(a.payload.alarmType)] || `Loại ${str(a.payload.alarmType)}`}${str(a.payload.alarmValue) ? ` · ${str(a.payload.alarmValue)}${str(a.payload.alarmValueUnits)}` : ""}`]);
    return out;
  }
  const popupHtml = (v, extra) => `<div class="gps-popup"><div class="gps-popup-title">${esc(v.name)}</div>`
    + details(v).map(([k, val]) => `<div><b>${esc(k)}</b>: ${esc(val)}</div>`).join("")
    + (v.lat !== null ? `<a href="https://www.google.com/maps?q=${v.lat},${v.lng}" target="_blank" rel="noreferrer">Mở Google Maps →</a>` : "") + (extra || "") + `</div>`;

  // ---- Tải Leaflet (CDN) một lần -------------------------------------------------------------------------------
  function loadScript(src) { return new Promise((ok, fail) => { const s = document.createElement("script"); s.src = src; s.onload = ok; s.onerror = () => fail(new Error(`Không tải được ${src}`)); document.head.appendChild(s); }); }
  function loadCss(href) { const l = document.createElement("link"); l.rel = "stylesheet"; l.href = href; document.head.appendChild(l); }
  function loadLeaflet() {
    leafletP = leafletP || (async () => {
      loadCss(LEAFLET + "leaflet.min.css"); loadCss(CLUSTER + "MarkerCluster.min.css"); loadCss(CLUSTER + "MarkerCluster.Default.min.css");
      await loadScript(LEAFLET + "leaflet.min.js");
      await loadScript(CLUSTER + "leaflet.markercluster.min.js");
    })().catch((e) => { leafletP = null; throw e; });
    return leafletP;
  }

  function initMap() {
    if (mapReady) return;
    mapReady = true;
    loadLeaflet().then(() => {
      map = L.map("gpsMap", { center: [16, 107], zoom: 5, attributionControl: false });
      const tiles = L.tileLayer(TILES, { maxZoom: 19, attribution: "Tiles &copy; Esri" }).addTo(map);
      let failed = 0;
      tiles.on("tileload", () => { failed = 0; $("gpsTileErr").hidden = true; });
      tiles.on("tileerror", () => { if (++failed >= 4) $("gpsTileErr").hidden = false; });
      for (const s of SOVEREIGNTY) {
        L.marker([s.lat, s.lng], { interactive: false, keyboard: false, icon: L.divIcon({ className: "", iconSize: [0, 0], html: `<div class="gps-sov">${s.text}</div>` }) }).addTo(map);
      }
      cluster = L.markerClusterGroup({ showCoverageOnHover: false, maxClusterRadius: 50, spiderfyOnMaxZoom: false, zoomToBoundsOnClick: false });
      cluster.on("clusterclick", (e) => {
        const codes = e.layer.getAllChildMarkers().map((m) => m.deviceCode);
        showClusterList(codes);
        const b = e.layer.getBounds();
        if (b.getNorthEast().equals(b.getSouthWest())) map.setView(b.getCenter(), Math.max(map.getZoom(), 14));
        else e.layer.zoomToBounds({ padding: [48, 48] });
      });
      map.addLayer(cluster);
      trackLayer = L.layerGroup().addTo(map);
      $("gpsMapLoading").hidden = true;
      drawMarkers(true);
    }).catch((e) => { $("gpsMapLoading").textContent = `Không khởi tạo được bản đồ: ${e.message}. Kiểm tra mạng rồi tải lại trang.`; mapReady = false; });
  }

  // ---- Vẽ marker ---------------------------------------------------------------------------------------------
  function iconFor(v) {
    const ring = v.alarms.length ? COLORS.alarm : "#fff";
    const label = v.xe ? esc(v.xe) : "";
    return L.divIcon({ className: "", iconSize: [34, 34], iconAnchor: [17, 17], popupAnchor: [0, -14],
      html: `<div class="gps-pin" style="background:${COLORS[v.kind]};border-color:${ring}">${label}</div>` });
  }
  function drawMarkers(fit) {
    if (!map || !cluster) return;
    const views = state.devices.map(deviceView).filter((v) => v.lat !== null);
    const keep = new Set(views.map((v) => v.d.deviceCode));
    for (const [code, m] of markers) if (!keep.has(code)) { cluster.removeLayer(m); markers.delete(code); }
    const added = [];
    for (const v of views) {
      let m = markers.get(v.d.deviceCode);
      if (!m) {
        m = L.marker([v.lat, v.lng], { icon: iconFor(v), title: v.name }).bindPopup(() => popupHtml(deviceView(state.devices.find((x) => x.deviceCode === v.d.deviceCode)) || v), { maxWidth: 340 });
        m.deviceCode = v.d.deviceCode;
        m.on("click", () => select(v.d.deviceCode, { fly: false }));
        markers.set(v.d.deviceCode, m); added.push(m);
      } else {
        m.setIcon(iconFor(v));
        m.options.title = v.name;
        if (!m.getLatLng().equals([v.lat, v.lng])) { cluster.removeLayer(m); m.setLatLng([v.lat, v.lng]); added.push(m); }
      }
    }
    if (added.length) cluster.addLayers(added);
    if (fit && views.length) map.fitBounds(L.latLngBounds(views.map((v) => [v.lat, v.lng])), { padding: [48, 48], maxZoom: 13 });
  }

  function showClusterList(codes) {
    const box = $("gpsClusterList");
    const list = codes.map((c) => state.devices.find((d) => d.deviceCode === c)).filter(Boolean).map(deviceView);
    box.innerHTML = `<div class="gps-cluster-head"><b>${list.length} xe gần nhau</b><button type="button" id="gpsClusterClose" aria-label="Đóng">×</button></div>`
      + list.map((v) => `<button type="button" class="gps-cluster-item" data-code="${esc(v.d.deviceCode)}"><span class="gps-dot" style="background:${COLORS[v.kind]}"></span>${esc(v.name)}<small>${KIND_TEXT[v.kind]}</small></button>`).join("");
    box.hidden = false;
  }

  // ---- Chọn thiết bị + đường đi ---------------------------------------------------------------------------------
  async function select(code, opts) {
    state.selected = code;
    renderList();
    const d = state.devices.find((x) => x.deviceCode === code);
    if (!d || !map) return;
    const v = deviceView(d);
    if (v.lat !== null && (!opts || opts.fly !== false)) {
      map.setView([v.lat, v.lng], Math.max(map.getZoom(), 12));
      L.popup({ maxWidth: 340 }).setLatLng([v.lat, v.lng]).setContent(popupHtml(v)).openOn(map);
    }
    await loadTrack();
  }
  async function loadTrack() {
    if (!trackLayer) return;
    trackLayer.clearLayers();
    $("gpsTrackInfo").textContent = "";
    if (!state.selected) return;
    const code = state.selected;
    try {
      const r = await fetch(`/api/gps/track?device=${encodeURIComponent(code)}&hours=${state.hours}`);
      const { points } = await r.json();
      if (state.selected !== code) return; // đã chọn xe khác trong lúc chờ
      const pts = points.map((e) => ({ lat: num(e.payload.lat), lng: num(e.payload.lng), at: e.eventTime })).filter((p) => p.lat !== null && p.lng !== null);
      $("gpsTrackInfo").textContent = pts.length ? `Đường đi ${state.hours >= 24 ? `${state.hours / 24} ngày` : `${state.hours} giờ`} qua: ${pts.length} điểm` : "Chưa có điểm nào trong khoảng thời gian này";
      if (pts.length > 1) L.polyline(pts.map((p) => [p.lat, p.lng]), { color: COLORS.track, weight: 3, opacity: 0.8 }).addTo(trackLayer);
      pts.forEach((p, i) => L.circleMarker([p.lat, p.lng], { radius: i === 0 ? 7 : 4, color: "#fff", weight: 1.5, fillColor: i === 0 ? COLORS.start : COLORS.track, fillOpacity: 1 })
        .bindTooltip(fmtTime(p.at)).addTo(trackLayer));
      if (pts.length > 1) map.fitBounds(L.latLngBounds(pts.map((p) => [p.lat, p.lng])), { padding: [60, 60], maxZoom: 14 });
    } catch { $("gpsTrackInfo").textContent = "Không tải được đường đi"; }
  }

  // ---- Danh sách + thống kê -----------------------------------------------------------------------------------
  function xeOptions(current) {
    const used = new Set(Object.values(state.mapping).filter(Boolean));
    const cars = (typeof baseCarsMeta !== "undefined" ? baseCarsMeta : []);
    return `<option value="">— Chưa gán xe —</option>` + cars.map((c) =>
      `<option value="${esc(c.code)}"${c.code === current ? " selected" : ""}>Xe ${esc(c.code)} · ${esc(c.item)}${used.has(c.code) && c.code !== current ? " (đã gán)" : ""}</option>`).join("");
  }
  function renderList() {
    const q = state.filter.toLowerCase();
    const views = state.devices.map(deviceView).filter((v) => !q || v.name.toLowerCase().includes(q) || v.d.deviceCode.toLowerCase().includes(q));
    const all = state.devices.map(deviceView);
    const count = (k) => all.filter((v) => v.kind === k).length;
    $("gpsStats").innerHTML = [
      ["Thiết bị có tín hiệu", all.filter((v) => v.kind === "moving" || v.kind === "still").length, `${all.length} thiết bị trong danh sách theo dõi`],
      ["Đang chạy", count("moving"), "trạng thái chuyển động"],
      ["Đứng yên", count("still"), "trạng thái đứng yên"],
      ["Mất tín hiệu", count("stale") + count("none"), "không có bản mới trong 2 giờ"],
      ["Đang cảnh báo", all.filter((v) => v.alarms.length).length, "pin yếu, nhiệt độ, mở cửa…"],
    ].map(([l, n, h]) => `<div class="gps-stat"><div class="gps-stat-label">${l}</div><div class="gps-stat-value">${n}</div><div class="gps-stat-hint">${h}</div></div>`).join("");

    $("gpsBadge").textContent = `${all.filter((v) => v.lat !== null).length} thiết bị có vị trí`;
    const addXe = $("gpsAddXe"), keep = addXe.value;
    addXe.innerHTML = xeOptions(""); addXe.value = keep;
    const now = Date.now() + state.offset;
    $("gpsList").innerHTML = views.length ? views.map((v) => `
      <div class="gps-row${v.d.deviceCode === state.selected ? " active" : ""}" data-code="${esc(v.d.deviceCode)}">
        <div class="gps-row-top">
          <span class="gps-dot" style="background:${COLORS[v.kind]}"></span>
          <b>${esc(v.name)}</b>
          ${v.alarms.length ? `<span class="gps-alarm">⚠ ${v.alarms.length}</span>` : ""}
          <span class="gps-kind">${KIND_TEXT[v.kind]}</span>
          ${state.canEdit ? `<button type="button" class="gps-remove" data-code="${esc(v.d.deviceCode)}" title="Bỏ thiết bị khỏi danh sách" aria-label="Bỏ thiết bị ${esc(v.d.deviceCode)}">×</button>` : ""}
        </div>
        <div class="gps-row-meta">
          <span>${v.xe ? `<code>${esc(v.d.deviceCode)}</code> · ` : ""}${v.at ? ago(v.at, now) : "chưa có bản vị trí"}</span>
          ${v.temp !== null ? `<span>${v.temp}°C</span>` : ""}${v.bat !== null ? `<span>pin ${v.bat}%</span>` : ""}${v.speed ? `<span>${v.speed} km/h</span>` : ""}
        </div>
        ${state.canEdit ? `<select class="gps-assign" data-code="${esc(v.d.deviceCode)}" aria-label="Gán thiết bị ${esc(v.d.deviceCode)} cho xe">${xeOptions(v.xe)}</select>` : ""}
      </div>`).join("") : `<div class="gps-empty">${all.length ? "Không có thiết bị khớp bộ lọc." : "Chưa cấu hình thiết bị nào. Nhập mã thiết bị ở trên rồi bấm Thêm — chỉ thiết bị trong danh sách mới hiện trên bản đồ."}</div>`;
  }

  function setError(msg) {
    state.error = msg;
    const el = $("gpsError");
    el.hidden = !msg;
    el.textContent = msg;
  }

  async function refresh(first) {
    try {
      const [dev, mp, cfg] = await Promise.all([
        fetch("/api/gps/devices").then(async (r) => {
          if (!r.ok) { const j = await r.json().catch(() => null); throw new Error(j && (j.error || j.msg) ? (j.error || j.msg) : `HTTP ${r.status}`); }
          return r.json();
        }),
        fetch("/api/gps/mapping").then((r) => r.json()),
        fetch("/api/gps/config").then((r) => r.json()),
      ]);
      state.devices = dev.devices; state.mapping = mp; state.sourceReady = cfg.sourceReady; state.canEdit = !!cfg.canEdit; $("gpsAddForm").hidden = !state.canEdit;
      state.offset = new Date(dev.serverTime).getTime() - Date.now();
      state.loaded = true;
      setError(cfg.sourceReady ? "" : "Chưa cấu hình nguồn dữ liệu: đặt CSDG_URL và CSDG_READ_TOKEN (biến môi trường hoặc lib/config.js).");
      const focusedSelect = document.activeElement && document.activeElement.classList && document.activeElement.classList.contains("gps-assign");
      if (!focusedSelect) renderList(); // đang mở dropdown gán xe thì không vẽ lại kẻo đóng mất
      drawMarkers(first && !state.selected);
      $("gpsUpdated").textContent = `Cập nhật ${new Date().toLocaleTimeString("vi-VN", { hour12: false })}`;
    } catch (e) {
      setError(location.protocol === "file:"
        ? "Đang mở index.html trực tiếp từ file nên không có dữ liệu GPS. Chạy `node server.js` rồi mở http://localhost:8080."
        : `Không kết nối được server GPS (${e.message}). Đang giữ dữ liệu lần trước.`);
    }
  }

  /** Lưu danh sách thiết bị cấu hình { mã thiết bị: mã xe | "" } rồi tải lại dữ liệu hiển thị. */
  async function putMapping(next, failMsg) {
    try {
      const r = await fetch("/api/gps/mapping", { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify(next) });
      if (!r.ok) { const j = await r.json().catch(() => null); throw new Error((j && j.error) || `HTTP ${r.status}`); }
      state.mapping = await r.json();
      setError("");
    } catch (e) { setError(`${failMsg}: ${e.message}`); return false; }
    await refresh(false);
    renderList(); // refresh bỏ qua vẽ lại khi dropdown đang focus; lưu xong thì vẽ lại chắc chắn
    return true;
  }
  async function saveMapping(code, xe) {
    const next = { ...state.mapping };
    if (xe) for (const k of Object.keys(next)) if (next[k] === xe) next[k] = ""; // một xe chỉ gắn một thiết bị
    next[code] = xe;
    await putMapping(next, "Không lưu được việc gán xe");
  }
  async function addDevice() {
    const input = $("gpsAddCode"), code = input.value.trim();
    if (!code) { input.focus(); return; }
    if (Object.prototype.hasOwnProperty.call(state.mapping, code)) { setError(`Thiết bị ${code} đã có trong danh sách.`); return; }
    const xe = $("gpsAddXe").value;
    const next = { ...state.mapping };
    if (xe) for (const k of Object.keys(next)) if (next[k] === xe) next[k] = "";
    next[code] = xe;
    if (await putMapping(next, "Không thêm được thiết bị")) { input.value = ""; $("gpsAddXe").value = ""; state.selected = code; renderList(); }
  }
  async function removeDevice(code) {
    if (!confirm(`Bỏ thiết bị ${code} khỏi danh sách theo dõi?\nBản đồ sẽ không còn hiển thị thiết bị này (dữ liệu bên csdg không bị xóa).`)) return;
    const next = { ...state.mapping };
    delete next[code];
    if (state.selected === code) { state.selected = null; if (trackLayer) trackLayer.clearLayers(); $("gpsTrackInfo").textContent = ""; }
    await putMapping(next, "Không xóa được thiết bị");
  }

  // ---- Sự kiện ----------------------------------------------------------------------------------------------
  function bind() {
    $("gpsAddForm").addEventListener("submit", (e) => { e.preventDefault(); addDevice(); });
    $("gpsList").addEventListener("click", (e) => {
      if (e.target.closest(".gps-assign")) return;
      const rm = e.target.closest(".gps-remove");
      if (rm) { removeDevice(rm.dataset.code); return; }
      const row = e.target.closest(".gps-row");
      if (row) select(row.dataset.code);
    });
    $("gpsList").addEventListener("change", (e) => { if (e.target.classList.contains("gps-assign")) saveMapping(e.target.dataset.code, e.target.value); });
    $("gpsSearch").addEventListener("input", (e) => { state.filter = e.target.value; renderList(); });
    $("gpsHours").addEventListener("change", (e) => { state.hours = Number(e.target.value); loadTrack(); });
    $("gpsClusterList").addEventListener("click", (e) => {
      if (e.target.closest("#gpsClusterClose")) { $("gpsClusterList").hidden = true; return; }
      const it = e.target.closest(".gps-cluster-item");
      if (it) select(it.dataset.code);
    });
    $("gpsRefresh").addEventListener("click", () => refresh(false));
  }

  let bound = false;
  window.GPS = {
    /** Gọi mỗi lần mở tab: lần đầu dựng bản đồ + bắt đầu tự tải lại; rời tab thì dừng. */
    onShow() {
      if (!bound) { bound = true; bind(); }
      initMap();
      if (map) setTimeout(() => map.invalidateSize(), 50);
      refresh(true);
      clearInterval(timer);
      timer = setInterval(() => refresh(false), REFRESH_MS);
    },
    onHide() { clearInterval(timer); timer = null; },
  };
})();
