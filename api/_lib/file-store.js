/**
 * Kho lưu bằng file cho chạy local (node server.js): mỗi bản đẩy một dòng ở data/iot-events.jsonl,
 * danh sách thiết bị ở data/device-map.json; toàn bộ được giữ trong RAM. KHÔNG dùng được trên Vercel (không có ổ đĩa ghi lâu dài).
 */
const fs = require("node:fs");
const path = require("node:path");
const { MAX_TRACK_POINTS } = require("./config");

function createFileStore(dataDir) {
  fs.mkdirSync(dataDir, { recursive: true });
  const eventsFile = path.join(dataDir, "iot-events.jsonl");
  const mapFile = path.join(dataDir, "device-map.json");
  const seen = new Set();
  /** deviceCode -> { pushes, lastReceivedAt, track: [event…] (tăng dần theo eventTime), alarms: Map(recordKey -> event) } */
  const devices = new Map();
  let mapping = {};
  try { mapping = JSON.parse(fs.readFileSync(mapFile, "utf8")); } catch { /* chưa có */ }
  const has = (code) => Object.prototype.hasOwnProperty.call(mapping, code);

  function ingest(ev) {
    if (seen.has(ev.key)) return false;
    seen.add(ev.key);
    let d = devices.get(ev.deviceCode);
    if (!d) { d = { pushes: 0, lastReceivedAt: ev.receivedAt, track: [], alarms: new Map() }; devices.set(ev.deviceCode, d); }
    d.pushes++;
    if (ev.receivedAt > d.lastReceivedAt) d.lastReceivedAt = ev.receivedAt;
    if (ev.kind === "location") {
      d.track.push(ev);
      if (d.track.length > 1) d.track.sort((a, b) => Date.parse(a.eventTime) - Date.parse(b.eventTime)); // đẩy trễ có thể đến sai thứ tự
      if (d.track.length > MAX_TRACK_POINTS) d.track.splice(0, d.track.length - MAX_TRACK_POINTS);
    } else if (ev.kind === "alarm") {
      d.alarms.set(String(ev.payload.alarmRecordId || ev.key), ev);
    }
    return true;
  }

  try {
    for (const line of fs.readFileSync(eventsFile, "utf8").split("\n")) {
      if (!line) continue;
      try { ingest(JSON.parse(line)); } catch { /* bỏ dòng hỏng */ }
    }
  } catch { /* chưa có file */ }
  const out = fs.createWriteStream(eventsFile, { flags: "a" });

  return {
    kind: "file",
    async getMapping() { return { ...mapping }; },
    async setMapping(obj) { mapping = { ...obj }; fs.writeFileSync(mapFile, JSON.stringify(mapping, null, 2)); },
    async isConfigured(code) { return has(code); },
    async addEvent(ev) {
      if (!has(ev.deviceCode) || !ingest(ev)) return false;
      out.write(JSON.stringify(ev) + "\n");
      return true;
    },
    async getDevices(codes) {
      return codes.map((deviceCode) => {
        const d = devices.get(deviceCode);
        return { deviceCode, pushes: d ? d.pushes : 0, lastReceivedAt: d ? d.lastReceivedAt : null, lastLocation: d ? d.track[d.track.length - 1] || null : null, alarms: d ? [...d.alarms.values()] : [] };
      });
    },
    async getTrack(code, sinceMs) {
      const d = devices.get(code);
      return d ? d.track.filter((e) => Date.parse(e.eventTime) >= sinceMs) : [];
    },
  };
}

module.exports = { createFileStore };
