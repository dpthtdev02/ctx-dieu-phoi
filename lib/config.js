// Cấu hình nguồn GPS. Biến môi trường (file /etc/ctx-dieu-phoi.env trên server) được ưu tiên; giá trị cố định dưới đây
// giữ để bản cũ không vỡ — nên chuyển token sang biến môi trường rồi xoá khỏi code.
module.exports = {
  /** erp-csdg (nơi thiết bị Winstar đẩy dữ liệu về). CTX đọc vị trí từ đây qua /api/iot/read/*. */
  CSDG_URL: process.env.CSDG_URL || "https://csdg.digiport.vn",
  /** Token đọc: phải GIỐNG HỆT IOT_READ_TOKEN trong .env của erp-csdg (401 nếu khác, 503 nếu csdg chưa đặt). */
  CSDG_READ_TOKEN: process.env.CSDG_READ_TOKEN || "K72rVuPEWjI9pJF0qagxXZuES7r3dMWxEIxPdtMpDkbpkxt9q6MhXRxr7gOw7XX1",
  /** Số thiết bị tối đa trong danh sách theo dõi (csdg cũng giới hạn 200 mã mỗi lần hỏi). */
  MAX_DEVICES: 200,
};
