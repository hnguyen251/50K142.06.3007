/* UC1 Đăng nhập · dữ liệu cho giao diện · thông báo */
const router = require('express').Router();
const { query, chayFileSql } = require('../db');
const { bat, loi, chuoi, kiemMatKhau, VAI_TRO } = require('../tien-ich');
const { taoPhien, huyPhien, can } = require('../phien');
const { duLieuCho } = require('../du-lieu');

/* POST /api/dang-nhap  { tenDangNhap, matKhau } */
router.post('/dang-nhap', bat(async (req, res) => {
  const u = chuoi(req.body.tenDangNhap), p = String(req.body.matKhau || '');
  if (!u) loi('Không được để trống!', 'username');                                  // 4a
  if (!p) loi('Không được để trống!', 'password');
  const [tk] = await query('SELECT * FROM TaiKhoan WHERE LOWER(TenDangNhap) = LOWER(@u)', { u });
  if (!tk || !kiemMatKhau(p, tk.MatKhau)) loi('Tên đăng nhập hoặc mật khẩu không đúng!', null, 401);   // 5a
  if (tk.TrangThai !== 'Hoạt động') loi('Tài khoản đã bị khoá, vui lòng liên hệ Chủ trọ!', null, 403);  // 6a
  const user = { tenDangNhap: tk.TenDangNhap, vaiTro: VAI_TRO[tk.VaiTro] };
  taoPhien(res, user);                                                              // 7: tạo phiên
  res.json({ ok: true, user });
}));

router.post('/dang-xuat', (req, res) => { huyPhien(req, res); res.json({ ok: true }); });

/* GET /api/du-lieu – toàn bộ dữ liệu người đang đăng nhập được phép xem */
router.get('/du-lieu', can(), bat(async (req, res) => res.json(await duLieuCho(req.user))));

/* POST /api/thong-bao/da-doc – đánh dấu đã đọc toàn bộ thông báo của mình */
router.post('/thong-bao/da-doc', can(), bat(async (req, res) => {
  await query('UPDATE ThongBao SET DaDoc = 1 WHERE TenDangNhap = @t', { t: req.user.tenDangNhap });
  res.json({ ok: true });
}));

/* POST /api/he-thong/khoi-tao-lai – đưa dữ liệu về như ban đầu (chỉ bật khi demo: CHO_PHEP_KHOI_TAO=1) */
router.post('/he-thong/khoi-tao-lai', bat(async (req, res) => {
  if (process.env.CHO_PHEP_KHOI_TAO !== '1') loi('Chức năng khởi tạo lại dữ liệu đang tắt.', null, 403);
  await chayFileSql('02_du_lieu_mau.sql');
  huyPhien(req, res);
  res.json({ ok: true });
}));

module.exports = router;
