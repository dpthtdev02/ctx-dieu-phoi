/**
 * Kho lưu bằng file cho chạy local (node server.js): chỉ giữ danh sách thiết bị được theo dõi { mã thiết bị: mã xe }
 * ở data/device-map.json. Vị trí không lưu ở đây — đọc trực tiếp từ erp-csdg. KHÔNG dùng được trên Vercel.
 */
const fs = require("node:fs");
const path = require("node:path");

function createFileStore(dataDir) {
  fs.mkdirSync(dataDir, { recursive: true });
  const mapFile = path.join(dataDir, "device-map.json");
  const scheduleFile = path.join(dataDir, "schedule.json");
  let mapping = {};
  let schedule = null;
  try { mapping = JSON.parse(fs.readFileSync(mapFile, "utf8")); } catch { /* chưa có */ }
  try { schedule = JSON.parse(fs.readFileSync(scheduleFile, "utf8")); } catch { /* chưa có */ }
  return {
    kind: "file",
    async getMapping() { return { ...mapping }; },
    async setMapping(obj) { mapping = { ...obj }; fs.writeFileSync(mapFile, JSON.stringify(mapping, null, 2)); },
    async isConfigured(code) { return Object.prototype.hasOwnProperty.call(mapping, code); },
    async getSchedule() { return schedule ? JSON.parse(JSON.stringify(schedule)) : null; },
    async setSchedule(obj) {
      if (!obj) {
        schedule = null;
        try { fs.unlinkSync(scheduleFile); } catch { /* chưa có */ }
      } else {
        schedule = JSON.parse(JSON.stringify(obj));
        fs.writeFileSync(scheduleFile, JSON.stringify(schedule, null, 2));
      }
    },
  };
}

module.exports = { createFileStore };
