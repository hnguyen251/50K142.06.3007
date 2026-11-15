/* =========================================================
   server.js – Điểm khởi động backend
   - Phục vụ giao diện (thư mục ../frontend) và ảnh tải lên (/uploads)
   - Các API nằm dưới /api, trả về JSON
   Chạy: npm start  ->  mở http://localhost:3000
   ========================================================= */
const path = require('path');
const fs = require('fs');

/* Đọc file .env (KEY=VALUE mỗi dòng) vào process.env */
const envFile = path.join(__dirname, '..', '.env');
if (fs.existsSync(envFile)) {
  for (const dong of fs.readFileSync(envFile, 'utf8').split(/\r?\n/)) {
    const m = /^\s*([\w.]+)\s*=\s*(.*?)\s*$/.exec(dong);
    if (m && !dong.trim().startsWith('#') && process.env[m[1]] === undefined) process.env[m[1]] = m[2].replace(/^"(.*)"$/, '$1');
  }
}

const express = require('express');
const db = require('./db');
const { docPhien } = require('./phien');
const { LoiNghiepVu, bat } = require('./tien-ich');

const app = express();
app.use(express.json({ limit: '12mb' }));                 // ảnh gửi dạng base64 nên cần giới hạn lớn hơn mặc định

/* ---------- API ---------- */
const api = express.Router();
api.use(bat(docPhien));                          // đọc phiên đăng nhập trước mọi API
api.use('/', require('./routes/tai-khoan'));
api.use('/phong', require('./routes/phong'));
api.use('/nguoi-thue', require('./routes/nguoi-thue'));
api.use('/hop-dong', require('./routes/hop-dong'));
api.use('/', require('./routes/thu-tien'));
api.use('/', require('./routes/nhan-vien'));
api.use((req, res) => res.status(404).json({ loi: 'Không tìm thấy API: ' + req.method + ' ' + req.originalUrl }));
app.use('/api', api);

/* ---------- Ảnh tải lên + giao diện ---------- */
app.use('/uploads', express.static(path.join(__dirname, '..', 'uploads')));
app.use(express.static(path.join(__dirname, '..', '..', 'frontend')));

/* ---------- Xử lý lỗi chung ----------
   Lỗi nghiệp vụ -> 400 kèm câu thông báo đúng đặc tả; lỗi khác -> 500 "Lỗi hệ thống" (nhánh lỗi hệ thống trong đặc tả) */
app.use((err, req, res, next) => {
  if (err instanceof LoiNghiepVu) return res.status(err.ma).json({ loi: err.message, truong: err.truong || null });
  if (err.type === 'entity.too.large') return res.status(413).json({ loi: 'Ảnh vượt quá dung lượng cho phép!' });
  console.error(err);
  res.status(500).json({ loi: 'Đã xảy ra lỗi hệ thống. Vui lòng thử lại sau!' });
});

async function khoiDong() {
  await db.ketNoi();
  if (db.DRIVER === 'sqlite') {            // chế độ kiểm thử: tạo CSDL tạm + dữ liệu mẫu
    await db.chayFileSql('01_tao_csdl.sql');
    await db.chayFileSql('02_du_lieu_mau.sql');
  }
  if (process.env.TU_DONG === '1') require('./tu-dong').batDau();
  const port = Number(process.env.PORT || 3000);
  app.listen(port, () => console.log(`Máy chủ đang chạy: http://localhost:${port}`));
}
if (require.main === module) khoiDong().catch(e => { console.error('Không khởi động được máy chủ:', e.message); process.exit(1); });

module.exports = { app, khoiDong };
