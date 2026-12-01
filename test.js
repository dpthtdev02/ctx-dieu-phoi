// Kiểm tra nhanh: node test.js — dựng DB tạm + server thật, thử tổng báo giá, công thức ngày, quyền và nhật ký.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { spawn } = require("node:child_process");
const { cascadeCarDates, parseQty } = require("./lib/db");

// Công thức thuần
assert.equal(parseQty("0,090%"), 0.0009);
assert.equal(parseQty("27"), 27);
assert.deepEqual(cascadeCarDates({ pol: "南京 - Nam Kinh", pickup: "2026-11-30" }, { pickup: "2026-12-01" }),
  { pickup: "2026-12-01", co: "2026-12-03", eta_hk: "2026-12-06", eta_kt: "2026-12-07", eta_sp: "2026-12-08" });
assert.deepEqual(cascadeCarDates({ pol: "中山 - Trung sơn", pickup: "2026-12-06" }, { pickup: "2026-12-10", eta_kt: "2026-12-20" }),
  { pickup: "2026-12-10", co: "2026-12-12", eta_hk: "2026-12-13", eta_kt: "2026-12-20", eta_sp: "2026-12-21" }, "cột tự nhập phải được giữ");

(async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "ctx-test-"));
  const port = 18000 + Math.floor(Math.random() * 1000);
  const srv = spawn(process.execPath, [path.join(__dirname, "server.js")], { env: { ...process.env, PORT: String(port), DATA_DIR: dir, ADMIN_PASSWORD: "matkhau-test" }, stdio: ["ignore", "pipe", "inherit"] });
  await new Promise((ok) => srv.stdout.on("data", (b) => String(b).includes("CTX điều phối") && ok()));
  const base = `http://localhost:${port}`;
  let cookie = "";
  const call = async (method, url, body) => {
    const r = await fetch(base + url, { method, headers: { cookie, ...(body ? { "content-type": "application/json" } : {}) }, body: body && JSON.stringify(body) });
    const sc = r.headers.get("set-cookie"); if (sc) cookie = sc.split(";")[0];
    return { status: r.status, body: await r.json() };
  };
  try {
    const pub = (await call("GET", "/api/public")).body;
    assert.equal(pub.quote.subtotal, 3_050_000_000);
    assert.equal(pub.quote.total, 3_294_000_000);
    assert.equal(pub.cars.length, 26);

    assert.equal((await call("PUT", "/api/admin/cars/1.1", { pickup: "2026-12-01" })).status, 401, "chưa đăng nhập không được sửa");
    assert.equal((await call("PUT", "/api/gps/mapping", { X: "" })).status, 401);
    assert.equal((await call("POST", "/api/auth/login", { username: "admin", password: "sai" })).status, 401);
    assert.equal((await call("POST", "/api/auth/login", { username: "admin", password: "matkhau-test" })).status, 200);

    const car = (await call("PUT", "/api/admin/cars/1.1", { pickup: "2026-12-01" })).body;
    assert.equal(car.eta_sp, "2026-12-08");
    assert.equal((await call("PUT", "/api/admin/cars/1.1", { pickup: "ngày sai" })).status, 400);

    const q = (await call("GET", "/api/admin/quote_items")).body.rows.find((r) => r.stt === "1");
    await call("PUT", `/api/admin/quote_items/${q.id}`, { qty: "3" });
    assert.equal((await call("GET", "/api/public")).body.quote.subtotal, 3_050_000_000 + 92_120_000);

    const log = (await call("GET", "/api/admin/audit")).body.rows;
    assert.equal(log[0].entity, "quote_items");
    assert.equal(log[1].entity, "cars");
    assert.equal(JSON.parse(log[1].before_json).pickup, "2026-11-30");

    const u = await call("POST", "/api/admin/users", { username: "bt", full_name: "Biên tập", role: "editor", password: "12345678" });
    assert.equal(u.status, 200);
    assert.equal(u.body.pass_hash, undefined, "không lộ hash");
    await call("POST", "/api/auth/logout", {});
    await call("POST", "/api/auth/login", { username: "bt", password: "12345678" });
    assert.equal((await call("GET", "/api/admin/users")).status, 403, "biên tập không quản lý người dùng");

    assert.equal((await fetch(`${base}/lib/db.js`)).status, 404);
    assert.equal((await fetch(`${base}/data/ctx.db`)).status, 404);
    console.log("OK — tất cả kiểm tra đều qua");
  } finally {
    srv.kill();
    fs.rmSync(dir, { recursive: true, force: true });
  }
})().catch((e) => { console.error(e); process.exit(1); });
