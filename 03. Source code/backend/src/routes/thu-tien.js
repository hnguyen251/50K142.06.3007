/* UC5 Quản lý thu tiền & công nợ (Chủ trọ) · UC10 Thanh toán (Người thuê) */
const router = require('express').Router();
const { query, tx, maMoi } = require('../db');
const { bat, loi, chuoi, batBuoc, soTien, homNay, bayGio, laNgay, fmtNgay, fmtTien, maCuaSo, luuAnh, guiThongBao, capNhatPhieuThu } = require('../tien-ich');
const { can } = require('../phien');

const MAX_HEN = 2;   // khoản nợ được hẹn lại tối đa 2 lần

async function layPhieu(q, id) {
  const [p] = await q(`SELECT p.*, h.MaNT, h.TrangThai AS TrangThaiHD, n.HoTen, ph.SoPhong,
                         p.TienPhong + p.TienDien + p.TienNuoc + p.PhiWifi + p.PhiVeSinh AS Tong
                       FROM PhieuThu p JOIN HopDong h ON h.MaHD = p.MaHD JOIN NguoiThue n ON n.MaNT = h.MaNT JOIN Phong ph ON ph.MaPhong = h.MaPhong
                       WHERE p.MaPT = @ma`, { ma: maCuaSo('PT', id) });
  if (!p) loi('Không tìm thấy phiếu thu!', null, 404);
  const [s] = await q(`SELECT COALESCE(SUM(SoTien), 0) AS Da FROM LanThanhToan WHERE MaPT = @ma AND TrangThaiXacNhan = N'Đã xác nhận'`, { ma: p.MaPT });
  const [cho] = await q(`SELECT * FROM LanThanhToan WHERE MaPT = @ma AND TrangThaiXacNhan = N'Chờ xác nhận'`, { ma: p.MaPT });
  p.conThieu = Number(p.Tong) - Number(s.Da);
  p.cho = cho || null;
  p.hanHienTai = p.NgayHenTra || p.NgayDenHan;
  return p;
}
async function ghiHenTra(q, p, moi, lyDo, conThieu) {
  const ma = await maMoi(q, 'LichSuHenTra', 'MaHT', 'HT');
  await q(`INSERT INTO LichSuHenTra (MaHT, MaPT, NgayHenTraTruoc, NgayHenTraMoi, LyDo, SoTienConThieu, NgayGhiNhan)
           VALUES (@ma, @pt, @truoc, @moi, @lyDo, @thieu, @ngay)`, { ma, pt: p.MaPT, truoc: p.hanHienTai, moi, lyDo, thieu: conThieu, ngay: homNay() });
}

/* POST /api/phieu-thu/:id/xac-nhan – UC5.2 Xác nhận lần thanh toán đang chờ, hoặc ghi nhận khoản Chủ trọ nhận trực tiếp */
router.post('/phieu-thu/:id/xac-nhan', can('CHU_TRO'), bat(async (req, res) => {
  const b = req.body;
  const phuongThuc = batBuoc(b.phuongThuc, 'phuongThuc'), ngay = batBuoc(b.ngay, 'ngay');
  batBuoc(b.soTien, 'soTien'); const nguoi = batBuoc(b.nguoiThucHien, 'nguoi');                         // 4a
  if (!['Tiền mặt', 'Chuyển khoản'].includes(phuongThuc)) loi('Phương thức thanh toán không hợp lệ!', 'phuongThuc');
  if (!laNgay(ngay) || ngay > homNay()) loi('Ngày thanh toán không hợp lệ!', 'ngay');                    // 5a
  const tien = soTien(b.soTien);
  if (!(tien > 0)) loi('Số tiền thực nhận không hợp lệ!', 'soTien');                                     // 6a
  const kq = await tx(async q => {
    const p = await layPhieu(q, req.params.id);
    if (p.conThieu <= 0) loi('Phiếu thu đã thanh toán đủ!');
    if (tien > p.conThieu) loi('Số tiền thực nhận không được lớn hơn số tiền còn thiếu!', 'soTien');       // 6b
    const motPhan = tien < p.conThieu;
    if (motPhan) {                                                                                       // trả một phần: bắt buộc ngày hẹn trả
      const hen = batBuoc(b.ngayHen, 'ngayHen');
      if (!laNgay(hen) || hen <= homNay()) loi('Ngày hẹn trả phải sau ngày hiện tại!', 'ngayHen');
    }
    const thoiDiem = ngay + 'T' + bayGio().slice(11);
    if (p.cho) {
      await q(`UPDATE LanThanhToan SET NgayThanhToan = @t, SoTien = @tien, PhuongThuc = @pt, NguoiThucHien = @nguoi,
               TrangThaiXacNhan = N'Đã xác nhận', NguoiGhiNhan = 'chutro' WHERE MaLTT = @ma`,
        { t: thoiDiem, tien, pt: phuongThuc, nguoi, ma: p.cho.MaLTT });
    } else {
      const ma = await maMoi(q, 'LanThanhToan', 'MaLTT', 'TT');
      await q(`INSERT INTO LanThanhToan (MaLTT, MaPT, NgayThanhToan, SoTien, PhuongThuc, TrangThaiXacNhan, NguoiThucHien, NguoiGhiNhan, AnhMinhChung, LyDoTuChoi)
               VALUES (@ma, @pt, @t, @tien, @phuongThuc, N'Đã xác nhận', @nguoi, 'chutro', NULL, NULL)`,
        { ma, pt: p.MaPT, t: thoiDiem, tien, phuongThuc, nguoi });
    }
    const pt = await capNhatPhieuThu(q, p.MaPT);
    if (motPhan) {   // phần còn thiếu chuyển vào công nợ với ngày hẹn trả mới
      await ghiHenTra(q, p, b.ngayHen, chuoi(b.ghiChu) || 'Hẹn trả phần còn lại', pt.conThieu);
      await q('UPDATE PhieuThu SET NgayHenTra = @hen WHERE MaPT = @ma', { hen: b.ngayHen, ma: p.MaPT });
    }
    await guiThongBao(q, p.MaNT, 'Xác nhận thanh toán', `Chủ trọ đã xác nhận khoản thanh toán ${fmtTien(tien)} kỳ ${p.KyThanhToan}.` +
      (motPhan ? ` Còn thiếu ${fmtTien(pt.conThieu)}, hẹn trả trước ${fmtNgay(b.ngayHen)}.` : ''), p.MaPT);
    return { motPhan, conThieu: pt.conThieu };
  });
  res.json(Object.assign({ ok: true, thongBao: kq.motPhan ? 'Đã ghi nhận thanh toán. Số tiền còn thiếu đã được ghi nhận vào công nợ!' : 'Xác nhận thanh toán thành công!' }, kq));
}));

/* POST /api/lan-thanh-toan/:id/tu-choi { lyDo } – UC5.2 Từ chối lần thanh toán chờ xác nhận (lý do không bắt buộc) */
router.post('/lan-thanh-toan/:id/tu-choi', can('CHU_TRO'), bat(async (req, res) => {
  const lyDo = chuoi(req.body.lyDo);
  await tx(async q => {
    const [l] = await q(`SELECT l.*, p.KyThanhToan, h.MaNT FROM LanThanhToan l JOIN PhieuThu p ON p.MaPT = l.MaPT JOIN HopDong h ON h.MaHD = p.MaHD
                         WHERE l.MaLTT = @ma`, { ma: maCuaSo('TT', req.params.id) });
    if (!l || l.TrangThaiXacNhan !== 'Chờ xác nhận') loi('Lần thanh toán không còn ở trạng thái chờ xác nhận!');
    await q(`UPDATE LanThanhToan SET TrangThaiXacNhan = N'Đã từ chối', LyDoTuChoi = @lyDo, NguoiGhiNhan = 'chutro' WHERE MaLTT = @ma`,
      { lyDo: lyDo || null, ma: l.MaLTT });
    await guiThongBao(q, l.MaNT, 'Từ chối thanh toán', `Khoản thanh toán kỳ ${l.KyThanhToan} bị từ chối.` + (lyDo ? ' Lý do: ' + lyDo : ''), l.MaPT);
  });
  res.json({ ok: true, thongBao: 'Từ chối thanh toán thành công!' });
}));

/* POST /api/phieu-thu/:id/gia-han { ngayMoi, lyDo } – UC5.3 Gia hạn công nợ (tối đa 2 lần) */
router.post('/phieu-thu/:id/gia-han', can('CHU_TRO'), bat(async (req, res) => {
  const kq = await tx(async q => {
    const p = await layPhieu(q, req.params.id);
    if (p.SoLanHenLai >= MAX_HEN) loi('Khoản nợ đã hẹn lại tối đa 2 lần. Nếu đã quá ngày hẹn trả mà chưa thanh toán, vui lòng thanh lý hợp đồng!');
    if (p.conThieu <= 0) loi('Phiếu thu đã thanh toán đủ!');
    const moi = batBuoc(req.body.ngayMoi, 'ngayMoi'), lyDo = batBuoc(req.body.lyDo, 'lyDo');               // 5a
    if (!laNgay(moi) || moi <= p.hanHienTai || moi <= homNay())
      loi('Ngày hẹn trả mới phải sau ngày hẹn trả hiện tại và ngày hiện tại!', 'ngayMoi');                 // 6a
    await ghiHenTra(q, p, moi, lyDo, p.conThieu);
    const lan = p.SoLanHenLai + 1;
    await q('UPDATE PhieuThu SET NgayHenTra = @moi, SoLanHenLai = @lan WHERE MaPT = @ma', { moi, lan, ma: p.MaPT });
    // BR19: báo ngày hẹn trả mới cho người thuê
    await guiThongBao(q, p.MaNT, 'Gia hạn công nợ', `Ngày hẹn trả đã được cập nhật · Kỳ ${p.KyThanhToan} · Vui lòng thanh toán đủ ${fmtTien(p.conThieu)} trước ngày ${fmtNgay(moi)}. Số lần đã hẹn lại: ${lan}.`, p.MaPT);
    return { soLanHenLai: lan };
  });
  res.json(Object.assign({ ok: true, thongBao: 'Gia hạn công nợ thành công!' }, kq));
}));

/* POST /api/phieu-thu/:id/thanh-toan { soTien, anh, tenAnh } – UC10 Người thuê gửi thanh toán chuyển khoản kèm minh chứng */
router.post('/phieu-thu/:id/thanh-toan', can('NGUOI_THUE'), bat(async (req, res) => {
  const b = req.body;
  batBuoc(b.soTien, 'soTien');
  const tien = soTien(b.soTien);
  if (!(tien > 0)) loi('Số tiền đã chuyển không hợp lệ!', 'soTien');
  if (!b.anh) loi('Không được để trống!', 'anh');
  await tx(async q => {
    const p = await layPhieu(q, req.params.id);
    if (p.MaNT !== req.user.tenDangNhap) loi('Bạn không có quyền thanh toán phiếu thu này!', null, 403);
    if (p.conThieu <= 0) loi('Phiếu thu đã thanh toán đủ!');
    if (p.cho) loi('Đã có khoản thanh toán đang chờ Chủ trọ xác nhận!');
    if (tien > p.conThieu) loi('Số tiền đã chuyển không được lớn hơn số tiền còn phải thanh toán!', 'soTien');
    const anh = luuAnh(b.anh, 'minh-chung', b.tenAnh, 'anh');
    const ma = await maMoi(q, 'LanThanhToan', 'MaLTT', 'TT');
    await q(`INSERT INTO LanThanhToan (MaLTT, MaPT, NgayThanhToan, SoTien, PhuongThuc, TrangThaiXacNhan, NguoiThucHien, NguoiGhiNhan, AnhMinhChung, LyDoTuChoi)
             VALUES (@ma, @pt, @t, @tien, N'Chuyển khoản', N'Chờ xác nhận', @nguoi, NULL, @anh, NULL)`,
      { ma, pt: p.MaPT, t: bayGio(), tien, nguoi: p.HoTen, anh });
    await guiThongBao(q, 'chutro', 'Thanh toán chờ xác nhận', `${p.HoTen} (${p.SoPhong}) đã gửi thanh toán ${fmtTien(tien)} kỳ ${p.KyThanhToan}, chờ xác nhận.`, p.MaPT);
  });
  res.json({ ok: true, thongBao: 'Gửi thanh toán thành công!' });
}));

module.exports = router;
