/* UC4 Quản lý hợp đồng: lập, gia hạn, thanh lý · UC8.2 cập nhật phí dịch vụ */
const router = require('express').Router();
const { query, tx, maMoi } = require('../db');
const { bat, loi, chuoi, batBuoc, soTien, homNay, laNgay, soNgay, fmtTien, maCuaSo, luuAnh, guiThongBao } = require('../tien-ich');
const { can } = require('../phien');

const layHD = async (q, id) => {
  const [h] = await q('SELECT * FROM HopDong WHERE MaHD = @ma', { ma: maCuaSo('HD', id) });
  if (!h) loi('Không tìm thấy hợp đồng!', null, 404);
  return h;
};
const tien = (v, truong, thongBao, choPhep0 = true) => {
  const n = soTien(v);
  if (!(choPhep0 ? n >= 0 : n > 0) || !Number.isFinite(n)) loi(thongBao, truong);
  return n;
};

/* POST /api/hop-dong – UC4.2 Lập hợp đồng (trạng thái "Chờ nhận phòng") */
router.post('/', can('CHU_TRO'), bat(async (req, res) => {
  const b = req.body;
  ['giaThue', 'tienCoc', 'tienDien', 'tienNuoc', 'ngayBatDau', 'ngayKetThuc', 'phongId'].forEach(k => batBuoc(b[k], k));
  if (!b.ngayDenHan) loi('Không được để trống!', 'ngayDenHan');
  if (!b.anhHopDong) loi('Không được để trống!', 'scan');
  const d = {
    giaThue: tien(b.giaThue, 'giaThue', 'Giá thuê không hợp lệ!', false),
    tienCoc: tien(b.tienCoc, 'tienCoc', 'Tiền cọc không được âm.'),
    tienDien: tien(b.tienDien, 'tienDien', 'Tiền điện không được âm.'),
    tienNuoc: tien(b.tienNuoc, 'tienNuoc', 'Tiền nước không được âm.'),
    phiWifi: tien(chuoi(b.phiWifi) || 0, 'phiWifi', 'Phí wifi phải là số không âm!'),
    phiVeSinh: tien(chuoi(b.phiVeSinh) || 0, 'phiVeSinh', 'Phí vệ sinh phải là số không âm!'),
    bd: b.ngayBatDau, kt: b.ngayKetThuc, han: Number(b.ngayDenHan)
  };
  if (!laNgay(d.bd)) loi('Ngày bắt đầu không hợp lệ!', 'ngayBatDau');
  if (!laNgay(d.kt) || d.kt <= d.bd) loi('Ngày kết thúc phải lớn hơn ngày bắt đầu!', 'ngayKetThuc');
  if (!Number.isInteger(d.han) || d.han < 1 || d.han > 31) loi('Ngày đến hạn thanh toán không hợp lệ!', 'ngayDenHan');

  const ma = await tx(async q => {
    const maNT = maCuaSo('NT', b.nguoiThueId), maPhong = maCuaSo('PH', b.phongId);
    const [n] = await q('SELECT * FROM NguoiThue WHERE MaNT = @nt', { nt: maNT });
    if (!n || n.TrangThai !== 'Dự kiến thuê') loi('Chỉ lập hợp đồng cho người thuê "Dự kiến thuê"!');
    const [daCo] = await q(`SELECT MaHD FROM HopDong WHERE MaNT = @nt AND TrangThai = N'Chờ nhận phòng'`, { nt: maNT });
    if (daCo) loi('Người thuê này đã có hợp đồng chờ nhận phòng!');
    // Phòng hợp lệ: Trống, chưa có HĐ chờ nhận, không bị người khác giữ chỗ, đủ sức chứa
    const [p] = await q('SELECT * FROM Phong WHERE MaPhong = @ma AND DaXoa = 0', { ma: maPhong });
    const [cho] = await q(`SELECT MaHD FROM HopDong WHERE MaPhong = @ma AND TrangThai = N'Chờ nhận phòng'`, { ma: maPhong });
    const [giu] = await q(`SELECT MaNT FROM NguoiThue WHERE MaPhongDuKien = @ma AND TrangThai = N'Dự kiến thuê' AND MaNT <> @nt`, { ma: maPhong, nt: maNT });
    const [oc] = await q(`SELECT COUNT(*) AS c FROM NguoiOCung WHERE MaNT = @nt AND TrangThai = N'Đang ở'`, { nt: maNT });
    if (!p || p.TrangThai !== 'Trống' || cho || giu) loi('Phòng không hợp lệ hoặc đã có người giữ chỗ!', 'phongId');
    if (1 + Number(oc.c) > p.SucChuaToiDa) loi('Số người ở vượt quá sức chứa tối đa của phòng!', 'phongId');

    const ma = await maMoi(q, 'HopDong', 'MaHD', 'HD');
    const anh = luuAnh(b.anhHopDong, 'hop-dong', b.tenTep, 'scan');
    await q(`INSERT INTO HopDong (MaHD, MaNT, MaPhong, GiaThue, TienDien, TienNuoc, PhiWifi, PhiVeSinh, TienCoc, NgayBatDau, NgayKetThuc,
               NgayDenHanThanhToan, AnhHopDong, NgayTraPhongDuKien, TrangThai)
             VALUES (@ma, @nt, @ph, @giaThue, @tienDien, @tienNuoc, @phiWifi, @phiVeSinh, @tienCoc, @bd, @kt, @han, @anh, NULL, N'Chờ nhận phòng')`,
      Object.assign({ ma, nt: maNT, ph: maPhong, anh }, d));
    // Chọn phòng khác phòng dự kiến -> cập nhật phòng giữ chỗ của người thuê
    if (n.MaPhongDuKien !== maPhong) await q('UPDATE NguoiThue SET MaPhongDuKien = @ph WHERE MaNT = @nt', { ph: maPhong, nt: maNT });
    return ma;
  });
  res.json({ ok: true, ma, thongBao: 'Lập hợp đồng thành công!' });
}));

/* POST /api/hop-dong/:id/gia-han { ngayKetThucMoi } – UC4.3 Gia hạn (chỉ HĐ sắp hết hạn / quá hạn, chưa báo trả) */
router.post('/:id/gia-han', can('CHU_TRO'), bat(async (req, res) => {
  const moi = batBuoc(req.body.ngayKetThucMoi, 'ngayMoi');
  await tx(async q => {
    const h = await layHD(q, req.params.id);
    const sapHet = h.TrangThai === 'Đang hiệu lực' && soNgay(homNay(), h.NgayKetThuc) <= 5;
    if (!sapHet || h.NgayTraPhongDuKien) loi('Hợp đồng không thuộc diện được gia hạn!');
    if (!laNgay(moi) || moi <= h.NgayKetThuc || moi <= homNay())
      loi('Ngày kết thúc mới phải lớn hơn ngày kết thúc hiện tại và ngày hiện tại!', 'ngayMoi');   // 4a
    const ma = await maMoi(q, 'LichSuGiaHan', 'MaGH', 'GH');
    await q(`INSERT INTO LichSuGiaHan (MaGH, MaHD, NgayGiaHan, NgayKetThucCu, NgayKetThucMoi) VALUES (@ma, @hd, @ngay, @cu, @moi)`,
      { ma, hd: h.MaHD, ngay: homNay(), cu: h.NgayKetThuc, moi });
    await q('UPDATE HopDong SET NgayKetThuc = @moi WHERE MaHD = @hd', { moi, hd: h.MaHD });
  });
  res.json({ ok: true, thongBao: 'Gia hạn hợp đồng thành công!' });
}));

/* POST /api/hop-dong/:id/thanh-ly – UC4.4 Thanh lý hợp đồng */
router.post('/:id/thanh-ly', can('CHU_TRO'), bat(async (req, res) => {
  const b = req.body;
  const kq = await tx(async q => {
    const h = await layHD(q, req.params.id);
    if (!['Đang hiệu lực', 'Chờ nhận phòng'].includes(h.TrangThai)) loi('Hợp đồng không thể thanh lý!');
    const choNhan = h.TrangThai === 'Chờ nhận phòng';       // 1a: không có ngày trả và tình trạng bàn giao
    const lyDo = batBuoc(b.lyDo, 'lyDo');
    const tinhTrang = choNhan ? '' : batBuoc(b.tinhTrang, 'tinhTrang');
    const ngayTra = choNhan ? homNay() : batBuoc(b.ngayTra, 'ngayTra');
    const kt = soTien(chuoi(b.khauTru) || 0);
    if (!(kt >= 0)) loi('Số tiền khấu trừ không hợp lệ!', 'khauTru');
    if (kt > 0 && !chuoi(b.lyDoKhauTru)) loi('Không được để trống!', 'lyDoKT');
    if (!laNgay(ngayTra) || (!choNhan && ngayTra < h.NgayBatDau)) loi('Ngày trả phòng không được nhỏ hơn ngày bắt đầu hợp đồng!', 'ngayTra');   // 5a
    // 6a: còn lần thanh toán chờ xác nhận thì chưa được thanh lý
    const [cho] = await q(`SELECT l.MaLTT FROM LanThanhToan l JOIN PhieuThu p ON p.MaPT = l.MaPT
                           WHERE p.MaHD = @hd AND l.TrangThaiXacNhan = N'Chờ xác nhận'`, { hd: h.MaHD });
    if (cho) loi('Còn khoản thanh toán chờ xác nhận. Vui lòng xác nhận thanh toán trước khi thanh lý!');

    const coc = Number(h.TienCoc), hoan = Math.max(0, coc - kt), vuot = Math.max(0, kt - coc);
    const ma = await maMoi(q, 'ThanhLyHopDong', 'MaTL', 'TL');
    await q(`INSERT INTO ThanhLyHopDong (MaTL, MaHD, NgayTraPhong, LyDoChuyenDi, TinhTrangBanGiao, SoTienKhauTru, LyDoKhauTru,
               SoTienCocHoan, SoTienVuotCoc, KetQuaThanhLy)
             VALUES (@ma, @hd, @ngay, @lyDo, @tt, @kt, @lyDoKT, @hoan, @vuot, @kq)`,
      { ma, hd: h.MaHD, ngay: ngayTra, lyDo, tt: tinhTrang || null, kt, lyDoKT: chuoi(b.lyDoKhauTru) || (kt ? null : 'Không khấu trừ'),
        hoan, vuot, kq: vuot > 0 ? 'Khấu trừ vượt tiền cọc' : 'Hoàn cọc' });
    await q(`UPDATE HopDong SET TrangThai = N'Đã thanh lý', NgayTraPhongDuKien = NULL WHERE MaHD = @hd`, { hd: h.MaHD });
    if (!choNhan) await q(`UPDATE Phong SET TrangThai = N'Trống' WHERE MaPhong = @ph`, { ph: h.MaPhong });   // phòng trở lại Trống
    await q(`UPDATE NguoiThue SET TrangThai = N'Đã trả phòng' WHERE MaNT = @nt`, { nt: h.MaNT });
    await q(`UPDATE NguoiOCung SET TrangThai = N'Đã chuyển đi', NgayChuyenDi = @ngay WHERE MaNT = @nt AND TrangThai = N'Đang ở'`, { ngay: ngayTra, nt: h.MaNT });
    await guiThongBao(q, h.MaNT, 'Thanh lý hợp đồng', vuot > 0
      ? `Số tiền khấu trừ lớn hơn tiền cọc, bạn còn thiếu ${fmtTien(vuot)}. Vui lòng liên hệ Chủ trọ!`
      : `Hợp đồng của bạn đã được thanh lý. Số tiền cọc hoàn: ${fmtTien(hoan)}.`, h.MaHD);
    return { hoan, vuot };
  });
  res.json(Object.assign({ ok: true, thongBao: 'Thanh lý hợp đồng thành công!' }, kq));
}));

/* PUT /api/hop-dong/:id/phi-dich-vu { phiWifi, phiVeSinh } – UC8.2 Cập nhật phí dịch vụ (0 = miễn phí) */
router.put('/:id/phi-dich-vu', can('CHU_TRO', 'NHAN_VIEN'), bat(async (req, res) => {
  batBuoc(req.body.phiWifi, 'phiWifi'); batBuoc(req.body.phiVeSinh, 'phiVeSinh');
  const w = tien(req.body.phiWifi, 'phiWifi', 'Phí wifi phải là số không âm!');
  const vs = tien(req.body.phiVeSinh, 'phiVeSinh', 'Phí vệ sinh phải là số không âm!');
  const h = await layHD(query, req.params.id);
  if (h.TrangThai !== 'Đang hiệu lực') loi('Chỉ cập nhật phí cho hợp đồng đang hiệu lực!');
  await query('UPDATE HopDong SET PhiWifi = @w, PhiVeSinh = @vs WHERE MaHD = @hd', { w, vs, hd: h.MaHD });
  res.json({ ok: true, thongBao: 'Cập nhật phí dịch vụ thành công!' });
}));

module.exports = router;
