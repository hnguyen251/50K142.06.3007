/* UC3 Quản lý người thuê: tạo hồ sơ (cấp tài khoản), chỉnh sửa, người ở cùng */
const router = require('express').Router();
const { query, tx, maMoi } = require('../db');
const { bat, loi, chuoi, batBuoc, homNay, laNgay, RE_CCCD, RE_SDT, bamMatKhau, matKhauNgauNhien, maCuaSo } = require('../tien-ich');
const { can } = require('../phien');

router.use(can('CHU_TRO'));
const so = s => chuoi(s).replace(/\s/g, '');

/* Người liên hệ khẩn cấp (bắt buộc đủ 3 trường) */
function docLienHe(lh = {}) {
  const hoTen = batBuoc(lh.hoTen, 'lhTen'), sdt = so(batBuoc(lh.sdt, 'lhSdt')), quanHe = batBuoc(lh.quanHe, 'lhQh');
  if (!RE_SDT.test(sdt)) loi('SĐT không hợp lệ!', 'lhSdt');
  return { hoTen, sdt, quanHe };
}
/* Danh sách người ở cùng (BR-UC3-02: trẻ em chưa có CCCD thì đánh dấu, không bắt buộc CCCD) */
function docNguoiOCung(ds = []) {
  return ds.map((o, i) => {
    // Trạng thái theo ngày chuyển đi: có ngày -> "Đã chuyển đi", không có -> "Đang ở"
    const ncd = o.ngayChuyenDi || null;
    if (ncd && !laNgay(ncd)) loi(`Người ở cùng ${i + 1}: Ngày chuyển đi không hợp lệ!`, 'oc');   // chỉ kiểm tra đúng định dạng ngày
    const r = { hoTen: chuoi(o.hoTen), cccd: so(o.cccd), sdt: so(o.sdt), chuaCoCCCD: !!o.chuaCoCCCD,
      trangThai: ncd || o.trangThai === 'Đã chuyển đi' ? 'Đã chuyển đi' : 'Đang ở', ngayChuyenDi: ncd };
    if (!r.hoTen) loi(`Người ở cùng ${i + 1}: Họ tên không được để trống!`, 'oc');
    if (!r.chuaCoCCCD && !RE_CCCD.test(r.cccd)) loi(`Người ở cùng ${i + 1}: CCCD không hợp lệ!`, 'oc');
    if (r.chuaCoCCCD) r.cccd = '';
    if (r.sdt && !RE_SDT.test(r.sdt)) loi(`Người ở cùng ${i + 1}: SĐT không hợp lệ!`, 'oc');
    if (r.trangThai === 'Đã chuyển đi' && !r.ngayChuyenDi) r.ngayChuyenDi = homNay();
    return r;
  });
}
async function luuNguoiOCung(q, maNT, ds) {
  await q('DELETE FROM NguoiOCung WHERE MaNT = @nt', { nt: maNT });
  for (const o of ds) {
    const ma = await maMoi(q, 'NguoiOCung', 'MaNOC', 'OC');
    await q(`INSERT INTO NguoiOCung (MaNOC, MaNT, HoTen, CCCD, SDT, ChuaCoCCCD, TrangThai, NgayChuyenDi)
             VALUES (@ma, @nt, @hoTen, @cccd, @sdt, @tre, @tt, @ncd)`,
      { ma, nt: maNT, hoTen: o.hoTen, cccd: o.cccd || null, sdt: o.sdt || null, tre: o.chuaCoCCCD, tt: o.trangThai, ncd: o.ngayChuyenDi });
  }
}
async function luuLienHe(q, maNT, lh) {
  const [cu] = await q('SELECT MaNLH FROM NguoiLienHe WHERE MaNT = @nt', { nt: maNT });
  if (cu) return q('UPDATE NguoiLienHe SET HoTen = @hoTen, SDT = @sdt, QuanHe = @quanHe WHERE MaNLH = @ma', Object.assign({ ma: cu.MaNLH }, lh));
  const ma = await maMoi(q, 'NguoiLienHe', 'MaNLH', 'LH');
  return q('INSERT INTO NguoiLienHe (MaNLH, MaNT, HoTen, SDT, QuanHe) VALUES (@ma, @nt, @hoTen, @sdt, @quanHe)', Object.assign({ ma, nt: maNT }, lh));
}

/* POST /api/nguoi-thue/kiem-tra-cccd { cccd } – UC3.2 bước 1: CCCD mới / người thuê cũ quay lại / đang thuê */
router.post('/kiem-tra-cccd', bat(async (req, res) => {
  const cccd = batBuoc(req.body.cccd, 'cccd0');
  if (!RE_CCCD.test(cccd)) loi('CCCD không hợp lệ!', 'cccd0');                                         // 3a
  const [n] = await query('SELECT MaNT, TrangThai FROM NguoiThue WHERE CCCD = @c', { c: cccd });
  if (n && n.TrangThai !== 'Đã trả phòng') loi('Người thuê này đang thuê hoặc dự kiến thuê!', 'cccd0'); // 4b
  res.json({ ok: true, cu: n ? n.MaNT : null });                                                     // 4a: hồ sơ cũ
}));

/* POST /api/nguoi-thue – UC3.2 Tạo thông tin người thuê (trạng thái Dự kiến thuê, giữ chỗ phòng, cấp tài khoản) */
router.post('/', bat(async (req, res) => {
  const b = req.body;
  const cccd = batBuoc(b.cccd, 'cccd'), hoTen = batBuoc(b.hoTen, 'hoTen'), sdt = so(batBuoc(b.sdt, 'sdt'));
  if (!RE_CCCD.test(cccd)) loi('CCCD không hợp lệ!', 'cccd');
  if (!RE_SDT.test(sdt)) loi('SĐT không hợp lệ!', 'sdt');                                            // 9a
  const lienHe = docLienHe(b.lienHe);
  if (!b.phongId) loi('Không được để trống!', 'phongChon');                                         // 8a
  const ngay = batBuoc(b.ngayDuKienNhan, 'ngayNhan');
  const oc = docNguoiOCung(b.nguoiOCung);

  const kq = await tx(async q => {
    const maPhong = maCuaSo('PH', b.phongId);
    const [p] = await q('SELECT * FROM Phong WHERE MaPhong = @ma AND DaXoa = 0', { ma: maPhong });
    if (!p || !['Trống', 'Sắp trống'].includes(p.TrangThai)) loi('Phòng không còn trống để giữ chỗ!', 'phongChon');
    const [cho] = await q(`SELECT MaHD FROM HopDong WHERE MaPhong = @ma AND TrangThai = N'Chờ nhận phòng'`, { ma: maPhong });
    const [giu] = await q(`SELECT MaNT FROM NguoiThue WHERE MaPhongDuKien = @ma AND TrangThai = N'Dự kiến thuê'`, { ma: maPhong });
    if (cho || giu) loi('Phòng đã có người thuê dự kiến!', 'phongChon');
    // 10a / BR-UC3-03: ngày nhận không trước hôm nay; phòng Sắp trống thì không trước ngày trả phòng dự kiến
    const [hd] = await q(`SELECT NgayTraPhongDuKien FROM HopDong WHERE MaPhong = @ma AND TrangThai = N'Đang hiệu lực'`, { ma: maPhong });
    if (!laNgay(ngay) || ngay < homNay() || (p.TrangThai === 'Sắp trống' && hd && hd.NgayTraPhongDuKien && ngay < hd.NgayTraPhongDuKien))
      loi('Ngày dự kiến nhận phòng không hợp lệ!', 'ngayNhan');
    if (1 + oc.length > p.SucChuaToiDa) loi('Số người ở vượt quá sức chứa tối đa của phòng!', 'oc');     // 11a

    const [cu] = await q('SELECT * FROM NguoiThue WHERE CCCD = @c', { c: cccd });
    if (cu && cu.TrangThai !== 'Đã trả phòng') loi('Người thuê này đang thuê hoặc dự kiến thuê!', 'cccd');   // 4b
    const matKhau = matKhauNgauNhien();
    const d = { hoTen, cccd, sdt, ma: maPhong, ngay, ghiChu: chuoi(b.ghiChu) };
    let maNT;
    if (cu) {                    // 12a: người thuê cũ quay lại – giữ mã NT, cấp mật khẩu mới
      maNT = cu.MaNT;
      await q(`UPDATE NguoiThue SET HoTen = @hoTen, SDT = @sdt, TrangThai = N'Dự kiến thuê', MaPhongDuKien = @ma,
               NgayDuKienNhanPhong = @ngay, GhiChu = @ghiChu WHERE MaNT = @nt`, Object.assign({ nt: maNT }, d));
      await q(`UPDATE TaiKhoan SET MatKhau = @mk, TrangThai = N'Hoạt động' WHERE TenDangNhap = @nt`, { mk: bamMatKhau(matKhau), nt: maNT });
    } else {                     // 13: mã NT tự sinh, cũng là tên đăng nhập
      maNT = await maMoi(q, 'NguoiThue', 'MaNT', 'NT');
      await q(`INSERT INTO TaiKhoan (TenDangNhap, MatKhau, VaiTro, TrangThai) VALUES (@nt, @mk, N'Người thuê', N'Hoạt động')`, { nt: maNT, mk: bamMatKhau(matKhau) });
      await q(`INSERT INTO NguoiThue (MaNT, HoTen, CCCD, SDT, TrangThai, MaPhongDuKien, NgayDuKienNhanPhong, GhiChu, TenDangNhap)
               VALUES (@nt, @hoTen, @cccd, @sdt, N'Dự kiến thuê', @ma, @ngay, @ghiChu, @nt)`, Object.assign({ nt: maNT }, d));
    }
    await luuLienHe(q, maNT, lienHe);
    await luuNguoiOCung(q, maNT, oc);
    return { ma: maNT, matKhau, cu: !!cu, soPhong: p.SoPhong };
  });
  res.json(Object.assign({ ok: true, thongBao: 'Tạo thông tin người thuê thành công!' }, kq));   // mật khẩu chỉ trả về 1 lần này
}));

/* PUT /api/nguoi-thue/:id – UC3.3 Chỉnh sửa thông tin người thuê (Dự kiến thuê / Đang thuê) */
router.put('/:id', bat(async (req, res) => {
  const b = req.body, maNT = maCuaSo('NT', req.params.id);
  const hoTen = batBuoc(b.hoTen, 'hoTen'), cccd = batBuoc(b.cccd, 'cccd'), sdt = so(batBuoc(b.sdt, 'sdt'));
  if (!RE_CCCD.test(cccd)) loi('CCCD không hợp lệ!', 'cccd');                                         // 5a
  if (!RE_SDT.test(sdt)) loi('SĐT không hợp lệ!', 'sdt');                                             // 6a
  const lienHe = docLienHe(b.lienHe);
  const oc = docNguoiOCung(b.nguoiOCung);
  await tx(async q => {
    const [n] = await q('SELECT * FROM NguoiThue WHERE MaNT = @nt', { nt: maNT });
    if (!n || n.TrangThai === 'Đã trả phòng') loi('Không thể chỉnh sửa người thuê đã trả phòng!', null, 404);
    const [trung] = await q('SELECT MaNT FROM NguoiThue WHERE CCCD = @c AND MaNT <> @nt', { c: cccd, nt: maNT });
    if (trung) loi('CCCD này đã tồn tại!', 'cccd');                                                   // 8a
    const duKien = n.TrangThai === 'Dự kiến thuê';
    let ngay = n.NgayDuKienNhanPhong;
    if (duKien) {
      ngay = batBuoc(b.ngayDuKienNhan, 'ngayNhan');
      if (!laNgay(ngay) || ngay < homNay()) loi('Ngày dự kiến nhận phòng không hợp lệ!', 'ngayNhan');  // 7a
    }
    const [p] = await q('SELECT SucChuaToiDa FROM Phong WHERE MaPhong = @ma', { ma: n.MaPhongDuKien });
    if (p && 1 + oc.filter(o => o.trangThai === 'Đang ở').length > p.SucChuaToiDa) loi('Số người ở vượt quá sức chứa tối đa của phòng!', 'oc');   // 9a
    await q(`UPDATE NguoiThue SET HoTen = @hoTen, CCCD = @cccd, SDT = @sdt, NgayDuKienNhanPhong = @ngay, GhiChu = @ghiChu WHERE MaNT = @nt`,
      { hoTen, cccd, sdt, ngay, ghiChu: duKien ? chuoi(b.ghiChu) : n.GhiChu, nt: maNT });
    await luuLienHe(q, maNT, lienHe);
    await luuNguoiOCung(q, maNT, oc);     // BR-UC3.3-03: người đã chuyển đi vẫn giữ trong danh sách (chỉ đổi trạng thái)
  });
  res.json({ ok: true, thongBao: 'Cập nhật thông tin người thuê thành công!' });
}));

module.exports = router;
