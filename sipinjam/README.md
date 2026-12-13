# SiPinjam Lab

Sistem peminjaman alat laboratorium untuk tugas Komputasi Awan (Tugas 9 sampai 13). Entitas: Mahasiswa, Alat, Peminjaman. Front-end (HTML, CSS, JavaScript) dan back-end (Flask) berkomunikasi lewat HTTP dengan format JSON. Tanpa database: data disimpan di dict Python dan berkas `backend/data.json`.

## Struktur
Satu repositori Git berisi front-end dan back-end (satu *codebase*):
```
sipinjam/
├── backend/                 REST API Flask
│   ├── app.py               aplikasi
│   ├── config.py            konfigurasi per lingkungan (development, testing, production)
│   ├── requirements.txt     deklarasi dependensi Python (versi dikunci)
│   ├── .env.example         contoh konfigurasi, disalin menjadi .env
│   └── test_api.py          uji otomatis API
├── frontend/                HTML, CSS, JavaScript
│   ├── package.json         deklarasi dependensi Node.js + skrip npm
│   ├── package-lock.json    versi dependensi yang terkunci
│   ├── .env.example         contoh konfigurasi, disalin menjadi .env
│   ├── scripts/gen-config.js  mengubah .env menjadi js/env.js
│   └── js/config.js         membaca konfigurasi dari window.__ENV__
└── scripts/                 skrip bash untuk EC2
```

## Penerapan Twelve-Factor App (Tugas 13)
| Prinsip | Penerapan |
|---|---|
| I. Codebase | Front-end dan back-end dilacak dalam satu repositori Git. Kode yang sama dipakai untuk laptop (development), EC2, dan Vercel; perbedaannya hanya pada konfigurasi. |
| II. Dependencies | Back-end: `backend/requirements.txt` dengan versi dikunci (`==`) dan dipasang di *virtual environment* `.venv`. Front-end: `frontend/package.json` + `package-lock.json` dipasang dengan `npm install`. Folder `.venv/` dan `node_modules/` tidak di-commit. |
| III. Config | Nilai yang berbeda antarlingkungan (alamat dan port, `SECRET_KEY`, lokasi data, CORS, alamat API, mode demo) dibaca dari *environment variable*. Saat development diisi lewat `.env` yang disalin dari `.env.example`; `.env` tidak di-commit. `backend/config.py` memilih `DevelopmentConfig`, `TestingConfig`, atau `ProductionConfig` sesuai `APP_ENV`. |

## Menjalankan di komputer lokal (development)
Back-end (terminal 1):
```bash
cd backend
python -m venv .venv
.venv\Scripts\activate                 # Linux/macOS: source .venv/bin/activate
pip install -r requirements.txt
copy .env.example .env                  # Linux/macOS: cp .env.example .env
python app.py                           # http://127.0.0.1:5000
```
Front-end (terminal 2, butuh Node.js 18+):
```bash
cd frontend
npm install
copy .env.example .env                  # Linux/macOS: cp .env.example .env
npm run dev                             # http://localhost:8000
```
`npm run dev` membuat `js/env.js` dari `.env`, lalu menjalankan server statis di port 8000.
Back-end juga tetap bisa menyajikan front-end langsung di `http://127.0.0.1:5000`.

Akun contoh: `admin@sipinjam.id` / `admin123` (admin), `budi@student.telkomuniversity.ac.id` / `budi123` (mahasiswa).

### Variabel konfigurasi
| Bagian | Variabel | Keterangan |
|---|---|---|
| Back-end | `APP_ENV` | `development`, `testing`, atau `production` |
| Back-end | `HOST`, `PORT`, `DEBUG` | alamat, port, dan mode debug Flask |
| Back-end | `SECRET_KEY` | kunci token login; wajib di-set di production |
| Back-end | `DATA_FILE`, `TOKEN_TTL_HOURS` | lokasi berkas data dan masa berlaku token |
| Back-end | `CORS_ORIGINS` | asal front-end yang boleh memanggil API |
| Back-end | `SERVE_FRONTEND` | back-end ikut menyajikan halaman front-end atau tidak |
| Front-end | `APP_ENV` | `development` atau `production` |
| Front-end | `API_BASE_URL` | alamat back-end |
| Front-end | `DEMO_MODE` | `true`, `false`, atau `auto` (otomatis menyala di `*.vercel.app`) |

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
cd backend && python test_api.py        # memakai APP_ENV=testing
```

## Deploy di EC2 (Amazon Linux 2023)
```bash
git clone <URL-REPO> && cd sipinjam && sudo bash scripts/deploy_ec2.sh
bash scripts/sipinjam_monitor.sh 5 2
```
Skrip memasang dependensi di `backend/.venv` dan membuat `backend/.env` production (`APP_ENV=production`, `SECRET_KEY` acak) bila belum ada. Buka port 5000 di Security Group untuk mengakses aplikasi. Hapus (terminate) instance setelah dokumentasi selesai.

## Deploy front-end di Vercel (Tugas 12 - PaaS)
Vercel menyajikan folder `frontend/` sebagai situs statis. Karena back-end Flask tidak ikut di-deploy,
front-end otomatis masuk **mode demo** saat dibuka dari domain `*.vercel.app`: permintaan API dijawab oleh
`frontend/js/mock-api.js` (aturan sama dengan `backend/app.py`) dan data disimpan di `localStorage` browser.

- Root Directory proyek Vercel: `sipinjam/frontend`
- Framework Preset: `Other`. `frontend/vercel.json` menjalankan `npm install` lalu `npm run config` untuk membuat `js/env.js` dari *environment variable* Vercel (tanpa variabel, mode demo menyala otomatis)
- `frontend/vercel.json` juga memasang header keamanan dasar
- Halaman profil anggota: `/anggota`
- Uji mode demo di lokal: `cd frontend && python -m http.server 8123`, lalu buka `http://localhost:8123/login.html?demo`
