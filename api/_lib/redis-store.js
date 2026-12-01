/**
 * Kho trên Upstash Redis qua REST (Vercel Marketplace → Upstash Redis tự đặt KV_REST_API_URL / KV_REST_API_TOKEN).
 * Chỉ giữ danh sách thiết bị được theo dõi: HASH `ctx:map` { mã thiết bị -> mã xe ("" = chưa gán) }.
 * Vị trí không lưu ở đây — đọc trực tiếp từ erp-csdg. Không cần thư viện: gửi lô lệnh tới `<url>/pipeline`.
 */
const MAP = "ctx:map";
const SCHEDULE = "ctx:schedule";

function createRedisStore(url, token) {
  const endpoint = `${url.replace(/\/+$/, "")}/pipeline`;

  /** Gửi một lô lệnh, trả mảng kết quả cùng thứ tự; lệnh nào lỗi thì ném lỗi. */
  async function run(commands) {
    const r = await fetch(endpoint, { method: "POST", headers: { authorization: `Bearer ${token}`, "content-type": "application/json" }, body: JSON.stringify(commands), signal: AbortSignal.timeout(8000) });
    if (!r.ok) throw new Error(`Redis HTTP ${r.status}`);
    return (await r.json()).map((x) => { if (x && x.error) throw new Error(`Redis: ${x.error}`); return x ? x.result : null; });
  }
  const pairs = (res) => {
    if (!res) return {};
    if (!Array.isArray(res)) return res; // RESP3 trả object
    const o = {};
    for (let i = 0; i + 1 < res.length; i += 2) o[res[i]] = res[i + 1];
    return o;
  };

  return {
    kind: "redis",
    async getMapping() { return pairs((await run([["HGETALL", MAP]]))[0]); },
    async setMapping(obj) {
      const flat = Object.entries(obj).flat();
      await run([["DEL", MAP], ...(flat.length ? [["HSET", MAP, ...flat]] : [])]);
    },
    async isConfigured(code) { return (await run([["HEXISTS", MAP, code]]))[0] === 1; },
    async getSchedule() {
      const raw = (await run([["GET", SCHEDULE]]))[0];
      if (!raw) return null;
      try { return JSON.parse(raw); } catch { return null; }
    },
    async setSchedule(obj) {
      if (!obj) {
        await run([["DEL", SCHEDULE]]);
      } else {
        await run([["SET", SCHEDULE, JSON.stringify(obj)]]);
      }
    },
  };
}

module.exports = { createRedisStore };
