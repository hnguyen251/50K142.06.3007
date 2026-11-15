/* Tạo CSDL QLPhongTro + bảng + dữ liệu mẫu trên SQL Server: npm run tao-csdl
   (Tương đương mở 2 file trong thư mục database bằng SSMS rồi bấm Execute) */
const fs = require('fs');
const path = require('path');
const envFile = path.join(__dirname, '..', '.env');
if (fs.existsSync(envFile)) for (const d of fs.readFileSync(envFile, 'utf8').split(/\r?\n/)) {
  const m = /^\s*([\w.]+)\s*=\s*(.*?)\s*$/.exec(d); if (m && !d.trim().startsWith('#')) process.env[m[1]] = m[2];
}
const sql = require('mssql');

(async () => {
  // Kết nối vào "master" bằng đúng 1 kết nối để lệnh USE có tác dụng cho các khối sau
  const pool = await new sql.ConnectionPool({
    server: process.env.DB_SERVER || 'localhost', port: Number(process.env.DB_PORT || 1433), database: 'master',
    user: process.env.DB_USER, password: process.env.DB_PASSWORD,
    options: { encrypt: false, trustServerCertificate: true, instanceName: process.env.DB_INSTANCE || undefined },
    pool: { min: 1, max: 1 }
  }).connect();
  for (const f of ['01_tao_csdl.sql', '02_du_lieu_mau.sql']) {
    const khoi = fs.readFileSync(path.join(__dirname, '..', 'database', f), 'utf8').split(/^\s*GO\s*$/im).map(s => s.trim()).filter(Boolean);
    for (const k of khoi) await pool.request().batch(k);
    console.log('Đã chạy', f);
  }
  await pool.close();
  console.log('Xong! Chạy "npm start" rồi mở http://localhost:' + (process.env.PORT || 3000));
})().catch(e => { console.error('Lỗi:', e.message); process.exit(1); });
