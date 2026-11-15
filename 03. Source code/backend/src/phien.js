/* =========================================================
   phien.js – Phiên đăng nhập & phân quyền (UC1)
   - Đăng nhập thành công: máy chủ tạo mã phiên ngẫu nhiên, gửi về trình duyệt bằng cookie HttpOnly.
   - Mỗi yêu cầu sau đó: đọc cookie -> biết ai đang dùng -> kiểm tra vai trò có được gọi API không.
   ========================================================= */
const crypto = require('crypto');
const { query } = require('./db');
const { VAI_TRO } = require('./tien-ich');

const COOKIE = 'qlpt_sid';
const HET_HAN = 8 * 60 * 60 * 1000;          // phiên hết hạn sau 8 giờ không dùng
const phien = new Map();                     // mã phiên -> { tenDangNhap, vaiTro, lanCuoi }

function docCookie(req) {
  const m = (req.headers.cookie || '').split(';').map(s => s.trim()).find(s => s.startsWith(COOKIE + '='));
  return m ? decodeURIComponent(m.slice(COOKIE.length + 1)) : null;
}
function taoPhien(res, user) {
  const sid = crypto.randomBytes(24).toString('hex');
  phien.set(sid, Object.assign({}, user, { lanCuoi: Date.now() }));
  res.setHeader('Set-Cookie', `${COOKIE}=${sid}; HttpOnly; Path=/; SameSite=Lax`);
}
function huyPhien(req, res) {
  const sid = docCookie(req); if (sid) phien.delete(sid);
  res.setHeader('Set-Cookie', `${COOKIE}=; HttpOnly; Path=/; Max-Age=0`);
}

/* Middleware: gắn req.user nếu phiên còn hiệu lực; tài khoản bị khoá giữa chừng thì huỷ phiên */
async function docPhien(req, res, next) {
  const sid = docCookie(req), s = sid && phien.get(sid);
  if (s && Date.now() - s.lanCuoi < HET_HAN) {
    const [tk] = await query('SELECT TrangThai, VaiTro FROM TaiKhoan WHERE TenDangNhap = @t', { t: s.tenDangNhap });
    if (tk && tk.TrangThai === 'Hoạt động') { s.lanCuoi = Date.now(); req.user = { tenDangNhap: s.tenDangNhap, vaiTro: VAI_TRO[tk.VaiTro] }; }
    else phien.delete(sid);
  } else if (sid) phien.delete(sid);
  next();
}

/* Middleware: chỉ cho các vai trò được liệt kê */
const can = (...vaiTro) => (req, res, next) => {
  if (!req.user) return res.status(401).json({ loi: 'Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại!' });
  if (vaiTro.length && !vaiTro.includes(req.user.vaiTro)) return res.status(403).json({ loi: 'Bạn không có quyền thực hiện chức năng này!' });
  next();
};

module.exports = { taoPhien, huyPhien, docPhien, can };
