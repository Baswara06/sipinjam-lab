# SiPinjam Lab

Sistem peminjaman alat laboratorium untuk tugas Komputasi Awan (Tugas 9, 10, dan 11). Entitas: Mahasiswa, Alat, Peminjaman. Front-end (HTML, CSS, JavaScript) dan back-end (Flask) berkomunikasi lewat HTTP dengan format JSON. Tanpa database: data disimpan di dict Python dan berkas `backend/data.json`.

## Struktur
- `frontend/` halaman `login.html`, `register.html`, `dashboard.html`, dan `js/`, `css/`.
- `backend/app.py` REST API (CRUD alat, mahasiswa, dan peminjaman, login, register, ringkasan dashboard, `/api/health`).
- `backend/test_api.py` uji otomatis API.
- `scripts/` skrip bash untuk EC2: `sipinjam_monitor.sh`, `loadtest.sh`, `deploy_ec2.sh`.

## Menjalankan di komputer lokal
```bash
cd backend
python -m venv .venv && source .venv/bin/activate      # Windows: .venv\Scripts\activate
pip install -r requirements.txt
python app.py                                          # back-end di http://localhost:5000
```
Buka `http://localhost:5000` (back-end ikut menyajikan front-end), atau jalankan front-end terpisah:
```bash
cd frontend && python -m http.server 8000              # buka http://localhost:8000
```
Akun contoh: `admin@sipinjam.id` / `admin123` (admin), `budi@student.telkomuniversity.ac.id` / `budi123` (mahasiswa).

## Endpoint utama
| Metode | Alamat | Keterangan |
|---|---|---|
| POST | `/api/register`, `/api/login` | daftar dan masuk (mengembalikan token) |
| GET/POST | `/api/alat` | daftar dan tambah alat (tambah: admin) |
| GET/PUT/DELETE | `/api/alat/<id>` | detail, ubah, hapus alat (ubah/hapus: admin) |
| GET/POST | `/api/mahasiswa`, `/api/mahasiswa/<id>` | CRUD data mahasiswa (admin) |
| GET/POST | `/api/peminjaman` | daftar dan ajukan peminjaman |
| GET/PUT/DELETE | `/api/peminjaman/<id>` | detail, ubah status (setujui, tolak, kembalikan), hapus |
| GET | `/api/summary`, `/api/health` | ringkasan dashboard, health check |

Alur status peminjaman: Menunggu, lalu Dipinjam (stok alat berkurang) dan Kembali (stok bertambah), atau Ditolak.

## Uji
```bash
cd backend && python test_api.py
```

## Deploy di EC2 (Amazon Linux 2023)
```bash
git clone <URL-REPO> && cd sipinjam && sudo bash scripts/deploy_ec2.sh
bash scripts/sipinjam_monitor.sh 5 2
```
Buka port 5000 di Security Group untuk mengakses aplikasi. Hapus (terminate) instance setelah dokumentasi selesai.

## Deploy front-end di Vercel (Tugas 12 - PaaS)
Vercel menyajikan folder `frontend/` sebagai situs statis. Karena back-end Flask tidak ikut di-deploy,
front-end otomatis masuk **mode demo** saat dibuka dari domain `*.vercel.app`: permintaan API dijawab oleh
`frontend/js/mock-api.js` (aturan sama dengan `backend/app.py`) dan data disimpan di `localStorage` browser.

- Root Directory proyek Vercel: `sipinjam/frontend`
- Framework Preset: `Other`, tanpa build command
- `frontend/vercel.json`: clean URL, `/` diarahkan ke halaman masuk, dan header keamanan dasar
- Halaman profil anggota: `/anggota`
- Uji mode demo di lokal: `cd frontend && python -m http.server 8123`, lalu buka `http://localhost:8123/login.html?demo`
