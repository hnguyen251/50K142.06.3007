HỆ THỐNG QUẢN LÝ CHO THUÊ PHÒNG TRỌ – NHÀ TRỌ BÁC HẬU (Frontend)
Nhóm 50K142.06 – giao diện làm theo đúng Figma của nhóm

Cách chạy: giao diện lấy dữ liệu từ backend (thư mục ../backend). Chạy backend theo backend/README.md (npm start)
rồi mở http://localhost:3000 bằng Chrome/Edge. Không mở file HTML trực tiếp. Máy cần có mạng để tải phông chữ và biểu tượng.
Tài khoản dùng thử (mật khẩu đều là 123456):
  - Chủ trọ:    chutro
  - Nhân viên:  NV0001   (NV0004 đã nghỉ việc -> bị khoá)
  - Người thuê: NT0003 (Phạm Thị D), NT0001 (Nguyễn Văn A), NT0006 (Lê Văn C), NT0008 (Nguyễn N – dự kiến thuê, chưa có hợp đồng)
  - Phòng P.104 (Sắp trống, có NT0010 giữ chỗ): vào Phòng trọ > icon Cập nhật trạng thái của P.104 để xem nút "Hủy báo trả phòng" bị khoá.
Đổi tài khoản: mở lại index.html và đăng nhập tài khoản khác (Figma không có nút Đăng xuất).
Đưa dữ liệu về ban đầu: mở http://localhost:3000/index.html?reset=1 (hoặc chạy lại: npm run tao-csdl)
Xem giải thích chi tiết trong "Giai thich ma nguon frontend.docx".
