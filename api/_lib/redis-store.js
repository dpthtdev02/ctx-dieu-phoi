/**
 * Kho lưu trên Upstash Redis qua REST (Vercel Marketplace → Upstash Redis tự đặt KV_REST_API_URL / KV_REST_API_TOKEN).
 * Không cần thư viện: gửi lô lệnh tới `<url>/pipeline`.
 *
 * Khóa (tiền tố ctx:):
 *   map            HASH  mã thiết bị -> mã xe ("" = chưa gán)   ← danh sách thiết bị được theo dõi
 *   seen:<key>     STRING chống lặp bản đẩy, hết hạn sau 7 ngày
 *   pushes:<dev>   STRING số bản đẩy đã nhận
 *   recv:<dev>     STRING lúc nhận bản gần nhất (ISO)
 *   track:<dev>    ZSET  bản vị trí (JSON), điểm = mốc định vị (ms)
 *   alarms:<dev>   HASH  alarmRecordId -> bản cảnh báo mới nhất (JSON)
 */
const { MAX_TRACK_POINTS } = require("./config");

const P = "ctx:";
const MAP = `${P}map`;
const SEEN_TTL_S = 7 * 24 * 3600;

function createRedisStore(url, token) {
  const endpoint = `${url.replace(/\/+$/, "")}/pipeline`;

  /** Gửi một lô lệnh, trả mảng kết quả cùng thứ tự; lệnh nào lỗi thì ném lỗi. */
  async function run(commands) {
    const r = await fetch(endpoint, { method: "POST", headers: { authorization: `Bearer ${token}`, "content-type": "application/json" }, body: JSON.stringify(commands) });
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
  const parse = (s) => { try { return JSON.parse(s); } catch { return null; } };

  return {
    kind: "redis",
    async getMapping() { return pairs((await run([["HGETALL", MAP]]))[0]); },
    async setMapping(obj) {
      const flat = Object.entries(obj).flat();
      await run([["DEL", MAP], ...(flat.length ? [["HSET", MAP, ...flat]] : [])]);
    },
    async isConfigured(code) { return (await run([["HEXISTS", MAP, code]]))[0] === 1; },

    /** false nếu thiết bị chưa cấu hình hoặc bản đẩy đã có (nền tảng thử lại). */
    async addEvent(ev) {
      const [configured, fresh] = await run([["HEXISTS", MAP, ev.deviceCode], ["SET", `${P}seen:${ev.key}`, "1", "NX", "EX", SEEN_TTL_S]]);
      if (configured !== 1 || fresh !== "OK") return false;
      const d = ev.deviceCode, json = JSON.stringify(ev);
      const cmds = [["INCR", `${P}pushes:${d}`], ["SET", `${P}recv:${d}`, ev.receivedAt]];
      if (ev.kind === "location") cmds.push(["ZADD", `${P}track:${d}`, String(Date.parse(ev.eventTime)), json], ["ZREMRANGEBYRANK", `${P}track:${d}`, "0", String(-(MAX_TRACK_POINTS + 1))]);
      else if (ev.kind === "alarm") cmds.push(["HSET", `${P}alarms:${d}`, String(ev.payload.alarmRecordId || ev.key), json]);
      await run(cmds);
      return true;
    },

    async getDevices(codes) {
      if (!codes.length) return [];
      const out = await run(codes.flatMap((c) => [["GET", `${P}recv:${c}`], ["GET", `${P}pushes:${c}`], ["ZRANGE", `${P}track:${c}`, "-1", "-1"], ["HVALS", `${P}alarms:${c}`]]));
      return codes.map((deviceCode, i) => {
        const [recv, pushes, last, alarms] = out.slice(i * 4, i * 4 + 4);
        return { deviceCode, pushes: Number(pushes) || 0, lastReceivedAt: recv || null, lastLocation: last && last[0] ? parse(last[0]) : null, alarms: (alarms || []).map(parse).filter(Boolean) };
      });
    },

    async getTrack(code, sinceMs) {
      const r = (await run([["ZRANGEBYSCORE", `${P}track:${code}`, String(sinceMs), "+inf"]]))[0] || [];
      return r.map(parse).filter(Boolean);
    },
  };
}

module.exports = { createRedisStore };
