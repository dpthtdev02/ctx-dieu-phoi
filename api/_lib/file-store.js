/**
 * Kho lưu bằng file cho chạy local (node server.js): chỉ giữ danh sách thiết bị được theo dõi { mã thiết bị: mã xe }
 * ở data/device-map.json. Vị trí không lưu ở đây — đọc trực tiếp từ erp-csdg. KHÔNG dùng được trên Vercel.
 */
const fs = require("node:fs");
const path = require("node:path");

function createFileStore(dataDir) {
  fs.mkdirSync(dataDir, { recursive: true });
  const mapFile = path.join(dataDir, "device-map.json");
  let mapping = {};
  try { mapping = JSON.parse(fs.readFileSync(mapFile, "utf8")); } catch { /* chưa có */ }
  return {
    kind: "file",
    async getMapping() { return { ...mapping }; },
    async setMapping(obj) { mapping = { ...obj }; fs.writeFileSync(mapFile, JSON.stringify(mapping, null, 2)); },
    async isConfigured(code) { return Object.prototype.hasOwnProperty.call(mapping, code); },
  };
}

module.exports = { createFileStore };
