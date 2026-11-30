/**
 * Chọn kho lưu:
 *  - Có KV_REST_API_URL + KV_REST_API_TOKEN (hoặc UPSTASH_REDIS_REST_URL/TOKEN) → Upstash Redis (Vercel).
 *  - Không có và đang chạy local → file trong data/ (node server.js).
 *  - Không có mà đang chạy trên Vercel → báo lỗi 503 rõ ràng (file/RAM không bền trên serverless).
 * Thông tin đăng nhập Redis là bí mật nên chỉ lấy từ biến môi trường Vercel, không viết cứng trong code.
 */
const path = require("node:path");

let store = null;

function getStore() {
  if (store) return store;
  const url = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
  if (url && token) {
    store = require("./redis-store").createRedisStore(url, token);
  } else if (process.env.VERCEL) {
    const err = new Error("Chưa kết nối Redis: vào Vercel → Storage → thêm Upstash Redis cho project (tự tạo KV_REST_API_URL / KV_REST_API_TOKEN) rồi Redeploy.");
    err.code = "NO_STORE";
    throw err;
  } else {
    store = require("./file-store").createFileStore(path.join(__dirname, "..", "..", "data"));
  }
  return store;
}

module.exports = { getStore };
