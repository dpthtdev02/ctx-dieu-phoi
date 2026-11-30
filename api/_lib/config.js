// Cấu hình CỐ ĐỊNH (không dùng .env). Thư mục api/ không được Vercel phục vụ như file tĩnh nên giá trị này không lộ ra web,
// nhưng nó nằm trong git: giữ repo private, hoặc chuyển sang biến môi trường Vercel sau.
//
// appKey/appSecret tự đặt: chính là chuỗi gắn trong URL push đăng ký với Winstar
//   https://<host>/api/iot/push/location?appKey=<APP_KEY>&appSecret=<APP_SECRET>
module.exports = {
  APP_KEY: "dev-3c3400b6d1d1",
  APP_SECRET: "b7fd03054b96dea6dfa1ef6d6f033e85",
  /** Múi giờ của trường "time" nền tảng gửi. */
  TIME_OFFSET: "+08:00",
  /** Mỗi thiết bị giữ tối đa chừng này bản vị trí. */
  MAX_TRACK_POINTS: 5000,
  /** Số thiết bị tối đa trong danh sách theo dõi. */
  MAX_DEVICES: 200,
};
