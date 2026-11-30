// Cấu hình CỐ ĐỊNH (không dùng .env). Thư mục api/ không được Vercel phục vụ như file tĩnh nên giá trị này không lộ ra web,
// nhưng nó nằm trong git: giữ repo private, hoặc chuyển sang biến môi trường Vercel sau.
module.exports = {
  /** erp-csdg (nơi thiết bị Winstar đẩy dữ liệu về). CTX đọc vị trí từ đây qua /api/iot/read/*. */
  CSDG_URL: "https://csdg.digiport.vn",
  /**
   * Token đọc: phải GIỐNG HỆT IOT_READ_TOKEN trong .env của erp-csdg trên server
   * (csdg gửi lỗi 401 nếu khác, 503 nếu chưa đặt).
   */
  CSDG_READ_TOKEN: "K72rVuPEWjI9pJF0qagxXZuES7r3dMWxEIxPdtMpDkbpkxt9q6MhXRxr7gOw7XX1",
  /** Số thiết bị tối đa trong danh sách theo dõi (csdg cũng giới hạn 200 mã mỗi lần hỏi). */
  MAX_DEVICES: 200,
};
