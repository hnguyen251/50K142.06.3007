/* Dữ liệu mẫu (giống dữ liệu trong Figma) – dùng để sinh file database/02_du_lieu_mau.sql */
const DB_VERSION = 5;
function buildSeed() {
  /* ---------- Phòng: 20 phòng P.101 – P.405 (+ P.108 đã xoá, chỉ còn trong lịch sử) ---------- */
  const doi = ['P.102', 'P.103', 'P.105', 'P.202', 'P.204', 'P.205', 'P.301', 'P.302', 'P.304', 'P.402', 'P.404'];
  const phong = [];
  let id = 1;
  [1, 2, 3, 4].forEach(t => {
    for (let i = 1; i <= 5; i++) {
      const so = 'P.' + t + '0' + i, d = doi.includes(so);
      phong.push({ id: id++, soPhong: so, loaiPhong: d ? 'Phòng đôi' : 'Phòng đơn', dienTich: d ? 28 : 20,
        giaThue: d ? 3200000 : 2500000, sucChua: d ? 3 : 2, trangThai: 'Trống', ghiChu: '', ngayTraDuKien: null, daXoa: false });
    }
  });
  phong.push({ id: 21, soPhong: 'P.108', loaiPhong: 'Phòng đôi', dienTich: 28, giaThue: 3200000, sucChua: 3, trangThai: 'Trống', ghiChu: '', ngayTraDuKien: null, daXoa: true });
  const P = so => phong.find(p => p.soPhong === so);
  Object.assign(P('P.101'), { trangThai: 'Đang ở', ghiChu: 'Có ban công' });
  Object.assign(P('P.102'), { ghiChu: 'Có ban công' });
  Object.assign(P('P.103'), { sucChua: 2 });
  Object.assign(P('P.201'), { trangThai: 'Sắp trống', ngayTraDuKien: '2026-11-03' });
  // P.104 đã báo trả và đang được giữ chỗ cho người thuê dự kiến -> nút Hủy báo trả bị khoá (BR15)
  Object.assign(P('P.104'), { trangThai: 'Sắp trống', ngayTraDuKien: '2026-11-30' });
  Object.assign(P('P.202'), { trangThai: 'Đang ở' });
  Object.assign(P('P.203'), { trangThai: 'Đang ở', ghiChu: 'Phòng có gác lửng, cửa sổ thoáng. Khu vực phơi đồ dùng chung ở tầng thượng.' });
  Object.assign(P('P.302'), { trangThai: 'Đang ở' });

  /* ---------- Người thuê ---------- */
  const nt = (id, ma, hoTen, cccd, sdt, so, trangThai, lienHe, extra) => Object.assign({
    id, ma, hoTen, cccd, sdt, phongId: P(so).id, trangThai, lienHe, ngayDuKienNhan: null, ghiChu: '', nguoiOCung: []
  }, extra || {});
  const nguoiThue = [
    nt(1, 'NT0001', 'Nguyễn Văn A', '046306009877', '0905123455', 'P.101', 'Đang thuê', { hoTen: 'Nguyễn Văn An', sdt: '0935637817', quanHe: 'Cha' }),
    nt(2, 'NT0002', 'Trần Thị B', '046306009876', '0905123454', 'P.102', 'Dự kiến thuê', { hoTen: 'Trần Văn Bình', sdt: '0905123460', quanHe: 'Cha' },
      { ngayDuKienNhan: '2026-11-15', ghiChu: 'Nhận phòng buổi sáng',
        nguoiOCung: [{ hoTen: 'Nguyễn Thị H', cccd: '046306009883', chuaCoCCCD: false, sdt: '0905123461', trangThai: 'Đang ở', ngayChuyenDi: null }] }),
    nt(3, 'NT0003', 'Phạm Thị D', '046306009880', '0905123458', 'P.203', 'Đang thuê', { hoTen: 'Phạm Văn Đức', sdt: '0905123463', quanHe: 'Anh/Chị/Em' }),
    nt(4, 'NT0004', 'Hoàng Văn E', '046306009878', '0905123459', 'P.301', 'Đã trả phòng', { hoTen: 'Nguyễn N N', sdt: '0987654321', quanHe: 'Cha' }),
    nt(5, 'NT0005', 'Võ Thị F', '046306009881', '0905123488', 'P.202', 'Đang thuê', { hoTen: 'Võ Văn Hùng', sdt: '0905123464', quanHe: 'Cha' }),
    nt(6, 'NT0006', 'Lê Văn C', '046306009879', '0905123457', 'P.201', 'Đang thuê', { hoTen: 'Lê Thị Dung', sdt: '0905123462', quanHe: 'Mẹ' }),
    nt(7, 'NT0007', 'Đặng Văn G', '046306009882', '0905123499', 'P.302', 'Đang thuê', { hoTen: 'Đặng Thị Lan', sdt: '0905123465', quanHe: 'Mẹ' }),
    // Người thuê dự kiến CHƯA có hợp đồng -> dùng để thử chức năng Lập hợp đồng
    nt(8, 'NT0008', 'Nguyễn N', '012345678900', '0332622826', 'P.105', 'Dự kiến thuê', { hoTen: 'Nguyễn N N', sdt: '0987654321', quanHe: 'Cha' },
      { ngayDuKienNhan: '2026-12-08', ghiChu: '',
        nguoiOCung: [{ hoTen: 'Trần Thị Trâm', cccd: '223456789101', chuaCoCCCD: false, sdt: '0899992548', trangThai: 'Đang ở', ngayChuyenDi: null },
                     { hoTen: 'Trần Gia Bảo', cccd: '', chuaCoCCCD: true, sdt: '0899992548', trangThai: 'Đang ở', ngayChuyenDi: null }] }),
    // P.104: người đang thuê đã báo trả + người dự kiến giữ chỗ -> dùng để xem trạng thái "Hủy báo trả phòng bị khoá"
    nt(9, 'NT0009', 'Trần Văn H', '046306009884', '0905123466', 'P.104', 'Đang thuê', { hoTen: 'Trần Văn Hải', sdt: '0905123467', quanHe: 'Cha' }),
    nt(10, 'NT0010', 'Lý Thị K', '046306009885', '0905123468', 'P.104', 'Dự kiến thuê', { hoTen: 'Lý Văn Khang', sdt: '0905123469', quanHe: 'Cha' },
      { ngayDuKienNhan: '2026-12-05', ghiChu: '' })
  ];

  /* ---------- Hợp đồng (tiền điện, tiền nước là mức thu cố định mỗi tháng) ---------- */
  const hd = (id, ma, ntId, so, bd, kt, trangThai, extra) => Object.assign({
    id, ma, nguoiThueId: ntId, phongId: P(so).id, ngayBatDau: bd, ngayKetThuc: kt, trangThai,
    giaThue: P(so).giaThue, tienDien: 300000, tienNuoc: 150000, phiWifi: 100000, phiVeSinh: 50000,
    tienCoc: 4000000, ngayDenHan: 10, banScan: '', tenTepScan: 'hop-dong-' + so.replace('.', '') + '.jpg',
    ngayTraDuKien: null, lichSuGiaHan: [], thanhLy: null
  }, extra || {});
  const hopDong = [
    hd(1, 'HĐ101-01', 1, 'P.101', '2026-08-01', '2027-07-31', 'Đang hiệu lực', { tienDien: 280000, tienNuoc: 120000, phiVeSinh: 100000, ngayDenHan: 5 }),
    hd(2, 'HĐ102-01', 2, 'P.102', '2026-11-15', '2027-05-14', 'Chờ nhận phòng', { tienNuoc: 70000, phiWifi: 0, phiVeSinh: 0, ngayDenHan: 5 }),
    hd(3, 'HĐ201-01', 6, 'P.201', '2025-10-01', '2026-11-05', 'Đang hiệu lực', { ngayTraDuKien: '2026-11-03' }),
    hd(4, 'HĐ203-01', 3, 'P.203', '2025-10-01', '2026-09-30', 'Đã thanh lý',
      { thanhLy: { ngayTra: '2026-09-30', lyDo: 'Ký hợp đồng mới', tinhTrang: 'Bình thường', khauTru: 0, lyDoKhauTru: '', tienCocHoan: 4000000, vuotCoc: 0 } }),
    hd(5, 'HĐ203-02', 3, 'P.203', '2026-10-01', '2026-10-31', 'Đang hiệu lực'),
    hd(6, 'HĐ301-01', 4, 'P.301', '2025-10-01', '2026-09-30', 'Đã thanh lý', { phiWifi: 0, phiVeSinh: 0, tienNuoc: 70000, ngayDenHan: 5,
      thanhLy: { ngayTra: '2026-09-28', lyDo: 'Chuyển nơi làm việc', tinhTrang: 'Phòng sạch, hỏng 1 ổ khóa cửa', khauTru: 300000, lyDoKhauTru: 'Thay ổ khóa cửa', tienCocHoan: 3700000, vuotCoc: 0 } }),
    hd(7, 'HĐ202-01', 5, 'P.202', '2026-01-01', '2026-12-31', 'Đang hiệu lực'),
    hd(8, 'HĐ302-01', 7, 'P.302', '2026-03-01', '2027-02-28', 'Đang hiệu lực', { tienDien: 200000, tienNuoc: 100000, phiWifi: 0, phiVeSinh: 0 }),
    hd(9, 'HĐ108-01', 1, 'P.108', '2025-01-01', '2025-12-31', 'Đã thanh lý',
      { thanhLy: { ngayTra: '2025-12-28', lyDo: 'Chuyển công tác', tinhTrang: 'Bình thường', khauTru: 0, lyDoKhauTru: '', tienCocHoan: 4000000, vuotCoc: 0 } }),
    hd(10, 'HĐ104-01', 9, 'P.104', '2026-06-01', '2026-11-30', 'Đang hiệu lực', { ngayTraDuKien: '2026-11-30' })
  ];

  /* ---------- Phiếu thu theo kỳ; mỗi phiếu có nhiều lần thanh toán ---------- */
  const lan = (id, ngay, gio, soTien, phuongThuc, trangThai, nguoi, extra) => Object.assign({
    id, ngay, gio, soTien, phuongThuc, trangThai, nguoiThucHien: nguoi, nguoiGhiNhan: 'Chủ trọ',
    minhChung: phuongThuc === 'Chuyển khoản' ? 'minh-hoa' : '', lyDoTuChoi: ''
  }, extra || {});
  const pt = (id, hdId, ky, k, han, extra) => Object.assign({
    id, hopDongId: hdId, ky, tienPhong: k[0], tienDien: k[1], tienNuoc: k[2], phiWifi: k[3], phiVeSinh: k[4],
    hanThanhToan: han, ngayHenTra: null, soLanHenLai: 0, lichSuHenTra: [], lanThanhToan: []
  }, extra || {});
  const LYDO = 'Chưa tìm thấy giao dịch chuyển khoản tương ứng.';
  const phieuThu = [
    pt(1, 1, '10/2026', [2500000, 280000, 120000, 100000, 100000], '2026-10-05',
      { lanThanhToan: [lan(1, '2026-10-03', '08:00', 3100000, 'Chuyển khoản', 'Đã xác nhận', 'Nguyễn Văn A', { minhChung: '' })] }),
    pt(2, 7, '10/2026', [3200000, 300000, 150000, 100000, 50000], '2026-10-10',
      { ngayHenTra: '2026-11-20', soLanHenLai: 1,
        lichSuHenTra: [{ ngay: '2026-10-25', lyDo: 'Hẹn trả phần còn lại', ngayGhi: '2026-10-05' }, { ngay: '2026-11-20', lyDo: 'Người thuê xin hẹn lại', ngayGhi: '2026-10-25' }],
        lanThanhToan: [lan(2, '2026-10-05', '10:00', 1500000, 'Tiền mặt', 'Đã xác nhận', 'Võ Thị F')] }),
    pt(3, 3, '10/2026', [2500000, 300000, 150000, 100000, 50000], '2026-10-10',
      { ngayHenTra: '2026-11-15', lichSuHenTra: [{ ngay: '2026-11-15', lyDo: 'Hẹn trả phần còn lại', ngayGhi: '2026-11-05' }],
        lanThanhToan: [
          lan(3, '2026-11-05', '09:00', 1000000, 'Tiền mặt', 'Đã xác nhận', 'Lê Văn C', { minhChung: 'minh-hoa' }),
          lan(4, '2026-11-06', '20:10', 2100000, 'Chuyển khoản', 'Đã từ chối', 'Lê Văn C', { lyDoTuChoi: 'Chưa nhận tiền' }),
          lan(5, '2026-11-07', '19:30', 2100000, 'Chuyển khoản', 'Chờ xác nhận', 'Lê Văn C')] }),
    pt(4, 5, '10/2026', [2500000, 300000, 150000, 100000, 50000], '2026-10-10',
      { ngayHenTra: '2026-11-10', lichSuHenTra: [{ ngay: '2026-11-10', lyDo: 'Hẹn trả phần còn lại', ngayGhi: '2026-10-10' }],
        lanThanhToan: [
          lan(6, '2026-10-10', '08:30', 1600000, 'Tiền mặt', 'Đã xác nhận', 'Phạm Thị D'),
          lan(7, '2026-11-03', '16:20', 1500000, 'Chuyển khoản', 'Đã từ chối', 'Phạm Thị D', { lyDoTuChoi: LYDO }),
          lan(8, '2026-11-04', '09:15', 1500000, 'Chuyển khoản', 'Chờ xác nhận', 'Phạm Thị D')] }),
    pt(5, 4, '09/2026', [2500000, 300000, 150000, 100000, 50000], '2026-10-10',
      { lanThanhToan: [
          lan(9, '2026-09-05', '14:10', 2300000, 'Chuyển khoản', 'Đã xác nhận', 'Phạm Thị D'),
          lan(10, '2026-11-03', '16:00', 800000, 'Chuyển khoản', 'Đã từ chối', 'Phạm Thị D', { lyDoTuChoi: LYDO })] }),
    pt(6, 6, '09/2026', [3200000, 300000, 70000, 0, 0], '2026-09-05',
      { lanThanhToan: [lan(11, '2026-09-05', '15:00', 3570000, 'Chuyển khoản', 'Đã xác nhận', 'Hoàng Văn E')] }),
    pt(7, 8, '10/2026', [3200000, 200000, 100000, 0, 0], '2026-10-10',
      { lanThanhToan: [lan(12, '2026-10-06', '11:00', 3500000, 'Chuyển khoản', 'Đã xác nhận', 'Đặng Văn G')] })
  ];

  const nhanVien = [
    { id: 1, ma: 'NV0001', hoTen: 'Nguyễn Minh Tuấn', cccd: '079088001234', sdt: '0912345678', trangThai: 'Đang làm việc', ghiChu: 'Ghi chỉ số điện nước hằng tháng' },
    { id: 2, ma: 'NV0002', hoTen: 'Trần Thị Mai Lan', cccd: '079190002345', sdt: '0987654321', trangThai: 'Đang làm việc', ghiChu: '' },
    { id: 3, ma: 'NV0003', hoTen: 'Lê Hoàng Nam', cccd: '079095003456', sdt: '0903112233', trangThai: 'Đang làm việc', ghiChu: '' },
    { id: 4, ma: 'NV0004', hoTen: 'Phạm Quốc Bảo', cccd: '079085003456', sdt: '0938445566', trangThai: 'Đã nghỉ việc', ghiChu: 'Nghỉ việc từ 30/09/2026.' }
  ];

  /* ---------- Chỉ số điện nước: mỗi phòng 1 bản ghi / tháng ---------- */
  const chiSo = [
    { id: 1, phongId: P('P.201').id, thang: '10/2026', dienCu: 2000, dienMoi: 2095, nuocCu: 400, nuocMoi: 404, nguoiGhi: 'NV0001', ngayGhi: '2026-10-31' },
    { id: 2, phongId: P('P.201').id, thang: '11/2026', dienCu: 2095, dienMoi: 2178, nuocCu: 404, nuocMoi: 411, nguoiGhi: 'NV0001', ngayGhi: '2026-11-08' }
  ];

  const taiKhoan = [
    { tenDangNhap: 'chutro', matKhau: '123456', vaiTro: 'CHU_TRO', ten: 'Hoàng Hậu' },
    ...nhanVien.map(v => ({ tenDangNhap: v.ma, matKhau: '123456', vaiTro: 'NHAN_VIEN', nhanVienId: v.id })),
    ...nguoiThue.map(n => ({ tenDangNhap: n.ma, matKhau: '123456', vaiTro: 'NGUOI_THUE', nguoiThueId: n.id }))
  ];

  const thongBao = [
    { id: 1, den: 'CHU_TRO', noiDung: 'Lê Văn C (P.201) đã gửi thanh toán 2.100.000 đ kỳ 10/2026, chờ xác nhận.', ngay: '2026-11-07', daDoc: false },
    { id: 2, den: 'CHU_TRO', noiDung: 'Phạm Thị D (P.203) đã gửi thanh toán 1.500.000 đ kỳ 10/2026, chờ xác nhận.', ngay: '2026-11-04', daDoc: false },
    { id: 3, den: 'NT:3', noiDung: 'Còn 3 ngày đến hạn thanh toán · Kỳ 10/2026 · Số tiền còn thiếu: 1.500.000 đ · Hạn: 10/11/2026.', ngay: '2026-11-07', daDoc: false }
  ];

  // Thông tin chuyển khoản hiển thị cho người thuê (UC10)
  const caiDat = { nganHang: 'Vietcombank (minh hoạ)', soTaiKhoan: '0000 0000 0000', chuTaiKhoan: 'HOANG HAU' };

  return { version: DB_VERSION, phong, nguoiThue, hopDong, phieuThu, nhanVien, chiSo, taiKhoan, thongBao, caiDat };
}
module.exports = { buildSeed };
