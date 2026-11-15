/* UC6 Quản lý nhân viên · UC8.1 Ghi chỉ số điện, nước */
const router = require('express').Router();
const { query, tx, maMoi } = require('../db');
const { bat, loi, chuoi, batBuoc, RE_CCCD, RE_SDT, bamMatKhau, matKhauNgauNhien, maCuaSo } = require('../tien-ich');
const { can } = require('../phien');

const so = s => chuoi(s).replace(/\s/g, '');

/* POST /api/nhan-vien/kiem-tra-cccd { cccd } – UC6.2 bước 1 */
router.post('/nhan-vien/kiem-tra-cccd', can('CHU_TRO'), bat(async (req, res) => {
  const cccd = batBuoc(req.body.cccd, 'cccd0');
  if (!RE_CCCD.test(cccd)) loi('CCCD không hợp lệ!', 'cccd0');                                         // 3a
  const [v] = await query('SELECT MaNV, TrangThai FROM NhanVien WHERE CCCD = @c', { c: cccd });
  if (v && v.TrangThai === 'Đang làm việc') loi('Nhân viên này đang làm việc!');                        // 4b
  res.json({ ok: true, cu: v ? v.MaNV : null });                                                     // 4a: nhân viên cũ quay lại
}));

/* POST /api/nhan-vien – UC6.2 Tạo thông tin nhân viên + cấp tài khoản (mật khẩu 8 ký tự ngẫu nhiên) */
router.post('/nhan-vien', can('CHU_TRO'), bat(async (req, res) => {
  const b = req.body;
  const cccd = batBuoc(b.cccd, 'cccd'), hoTen = batBuoc(b.hoTen, 'hoTen'), sdt = so(batBuoc(b.sdt, 'sdt'));   // 8a
  if (!RE_CCCD.test(cccd)) loi('CCCD không hợp lệ!', 'cccd');
  if (!RE_SDT.test(sdt)) loi('SĐT không hợp lệ!', 'sdt');                                             // 9a
  const kq = await tx(async q => {
    const [cu] = await q('SELECT * FROM NhanVien WHERE CCCD = @c', { c: cccd });
    if (cu && cu.TrangThai === 'Đang làm việc') loi('Nhân viên này đang làm việc!');
    const matKhau = matKhauNgauNhien(), d = { hoTen, cccd, sdt, ghiChu: chuoi(b.ghiChu) };
    let ma;
    if (cu) {                       // 10a: dùng lại mã cũ, mở khoá tài khoản, cấp mật khẩu mới
      ma = cu.MaNV;
      await q(`UPDATE NhanVien SET HoTen = @hoTen, SDT = @sdt, GhiChu = @ghiChu, TrangThai = N'Đang làm việc' WHERE MaNV = @ma`, Object.assign({ ma }, d));
      await q(`UPDATE TaiKhoan SET MatKhau = @mk, TrangThai = N'Hoạt động' WHERE TenDangNhap = @ma`, { ma, mk: bamMatKhau(matKhau) });
    } else {                        // mã NV tự sinh, cũng là tên đăng nhập
      ma = await maMoi(q, 'NhanVien', 'MaNV', 'NV');
      await q(`INSERT INTO TaiKhoan (TenDangNhap, MatKhau, VaiTro, TrangThai) VALUES (@ma, @mk, N'Nhân viên', N'Hoạt động')`, { ma, mk: bamMatKhau(matKhau) });
      await q(`INSERT INTO NhanVien (MaNV, HoTen, CCCD, SDT, TrangThai, GhiChu, TenDangNhap)
               VALUES (@ma, @hoTen, @cccd, @sdt, N'Đang làm việc', @ghiChu, @ma)`, Object.assign({ ma }, d));
    }
    return { ma, matKhau };
  });
  res.json(Object.assign({ ok: true, thongBao: 'Tạo thông tin nhân viên thành công!' }, kq));
}));

/* PUT /api/nhan-vien/:id – UC6.3 Chỉnh sửa (chuyển "Đã nghỉ việc" thì khoá tài khoản; không chuyển ngược lại – BR03) */
router.put('/nhan-vien/:id', can('CHU_TRO'), bat(async (req, res) => {
  const b = req.body, ma = maCuaSo('NV', req.params.id);
  const hoTen = batBuoc(b.hoTen, 'hoTen'), cccd = batBuoc(b.cccd, 'cccd'), sdt = so(batBuoc(b.sdt, 'sdt'));   // 4a
  if (!RE_CCCD.test(cccd)) loi('CCCD không hợp lệ!', 'cccd');                                          // 5a
  if (!RE_SDT.test(sdt)) loi('SĐT không hợp lệ!', 'sdt');                                              // 5b
  const trangThai = b.trangThai === 'Đã nghỉ việc' ? 'Đã nghỉ việc' : 'Đang làm việc';
  await tx(async q => {
    const [v] = await q('SELECT * FROM NhanVien WHERE MaNV = @ma', { ma });
    if (!v) loi('Không tìm thấy nhân viên!', null, 404);
    if (v.TrangThai === 'Đã nghỉ việc' && trangThai === 'Đang làm việc') loi('Không thể chuyển nhân viên đã nghỉ việc về "Đang làm việc" ở chức năng này!', 'trangThai');
    const [trung] = await q('SELECT MaNV FROM NhanVien WHERE CCCD = @c AND MaNV <> @ma', { c: cccd, ma });
    if (trung) loi('CCCD này đã tồn tại!', 'cccd');                                                      // 6a
    await q('UPDATE NhanVien SET HoTen = @hoTen, CCCD = @cccd, SDT = @sdt, GhiChu = @ghiChu, TrangThai = @tt WHERE MaNV = @ma',
      { hoTen, cccd, sdt, ghiChu: chuoi(b.ghiChu), tt: trangThai, ma });
    await q('UPDATE TaiKhoan SET TrangThai = @tt WHERE TenDangNhap = @ma', { tt: trangThai === 'Đã nghỉ việc' ? 'Bị khoá' : 'Hoạt động', ma });
  });
  res.json({ ok: true, thongBao: 'Cập nhật thông tin nhân viên thành công!' });
}));

/* DELETE /api/nhan-vien/:id – UC6.4 Xoá nhân viên (chỉ nhân viên "Đã nghỉ việc"; xoá cả tài khoản) */
router.delete('/nhan-vien/:id', can('CHU_TRO'), bat(async (req, res) => {
  const ma = maCuaSo('NV', req.params.id);
  await tx(async q => {
    const [v] = await q('SELECT TrangThai FROM NhanVien WHERE MaNV = @ma', { ma });
    if (!v) loi('Không tìm thấy nhân viên!', null, 404);
    if (v.TrangThai !== 'Đã nghỉ việc') loi('Chỉ xoá được nhân viên đã nghỉ việc!');
    await q('DELETE FROM NhanVien WHERE MaNV = @ma', { ma });
    await q('DELETE FROM TaiKhoan WHERE TenDangNhap = @ma', { ma });   // thông báo của tài khoản tự xoá theo (ON DELETE CASCADE)
  });
  res.json({ ok: true, thongBao: 'Xoá nhân viên thành công!' });
}));

/* POST /api/chi-so { phongId, dienCu, nuocCu, dienMoi, nuocMoi } – UC8.1 Ghi chỉ số điện, nước tháng hiện tại
   Mỗi phòng 1 bản ghi / tháng (ghi lại thì cập nhật). Chỉ số cũ = chỉ số mới của tháng gần nhất trước đó. */
router.post('/chi-so', can('CHU_TRO', 'NHAN_VIEN'), bat(async (req, res) => {
  const b = req.body, maPhong = maCuaSo('PH', b.phongId);
  const v = {};
  for (const k of ['dienCu', 'nuocCu', 'dienMoi', 'nuocMoi']) {
    const s = batBuoc(b[k], k);                                                                       // 7a
    if (!/^\d+$/.test(s)) loi('Chỉ số phải là số nguyên không âm!', k);
    v[k] = Number(s);
  }
  const d = new Date(), thang = d.getMonth() + 1, nam = d.getFullYear();
  await tx(async q => {
    const [p] = await q('SELECT TrangThai FROM Phong WHERE MaPhong = @ma AND DaXoa = 0', { ma: maPhong });
    if (!p) loi('Không tìm thấy phòng!', null, 404);
    const [truoc] = await q(`SELECT ChiSoDienMoi, ChiSoNuocMoi FROM ChiSoDienNuoc
                             WHERE MaPhong = @ma AND (Nam < @nam OR (Nam = @nam AND Thang < @thang)) ORDER BY Nam DESC, Thang DESC`,
      { ma: maPhong, nam, thang });
    if (truoc) { v.dienCu = truoc.ChiSoDienMoi; v.nuocCu = truoc.ChiSoNuocMoi; }
    if (v.dienMoi < v.dienCu) loi('Chỉ số điện mới không được nhỏ hơn chỉ số điện cũ!', 'dienMoi');
    if (v.nuocMoi < v.nuocCu) loi('Chỉ số nước mới không được nhỏ hơn chỉ số nước cũ!', 'nuocMoi');
    const [nay] = await q('SELECT MaCS FROM ChiSoDienNuoc WHERE MaPhong = @ma AND Thang = @thang AND Nam = @nam', { ma: maPhong, thang, nam });
    const t = Object.assign({ nguoi: req.user.tenDangNhap }, v);
    if (nay) await q(`UPDATE ChiSoDienNuoc SET ChiSoDienCu = @dienCu, ChiSoDienMoi = @dienMoi, ChiSoNuocCu = @nuocCu, ChiSoNuocMoi = @nuocMoi,
                      NguoiGhi = @nguoi WHERE MaCS = @ma`, Object.assign({ ma: nay.MaCS }, t));
    else {
      const ma = await maMoi(q, 'ChiSoDienNuoc', 'MaCS', 'CS');
      await q(`INSERT INTO ChiSoDienNuoc (MaCS, MaPhong, Thang, Nam, ChiSoDienCu, ChiSoDienMoi, ChiSoNuocCu, ChiSoNuocMoi, NguoiGhi)
               VALUES (@ma, @ph, @thang, @nam, @dienCu, @dienMoi, @nuocCu, @nuocMoi, @nguoi)`, Object.assign({ ma, ph: maPhong, thang, nam }, t));
    }
  });
  res.json({ ok: true, thongBao: 'Ghi nhận chỉ số điện, nước thành công!' });
}));

module.exports = router;
