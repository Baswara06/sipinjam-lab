# SiPinjam Lab

Sistem peminjaman alat laboratorium untuk mata kuliah Komputasi Awan dan Terdistribusi (Tugas 9 sampai 13), Universitas Telkom.

**Tugas 13 – SaaS (Twelve-Factor App)** dikerjakan oleh kelompok SAMSUL ULUM:
- Raihan Wendra Baswara (103012400330)
- Achmad Raffa Adhiyaksa (103012400200)

## Isi repositori
Satu repositori Git berisi front-end dan back-end (prinsip *Codebase*):

| Folder | Isi |
|---|---|
| `sipinjam/backend/` | REST API Flask (`app.py`, `config.py`, `requirements.txt`, `.env.example`, `test_api.py`) |
| `sipinjam/frontend/` | HTML, CSS, JavaScript (`package.json`, `package-lock.json`, `.env.example`, `scripts/gen-config.js`) |
| `sipinjam/scripts/` | skrip *deploy* ke EC2 |

Dokumentasi lengkap (struktur, penerapan Twelve-Factor, variabel konfigurasi, daftar endpoint, dan pengujian) ada di [`sipinjam/README.md`](sipinjam/README.md).

## Penerapan Twelve-Factor (Tugas 13)
| Prinsip | Penerapan singkat |
|---|---|
| I. Codebase | Front-end dan back-end berada dalam satu repositori; kode yang sama dipakai di laptop, EC2, dan Vercel. |
| II. Dependencies | Back-end: `requirements.txt` dengan versi dikunci dan `.venv`. Front-end: `package.json` dan `package-lock.json`. |
| III. Config | Nilai yang berbeda antarlingkungan dibaca dari *environment variable* (`.env`, tidak di-commit) lewat `.env.example` sebagai contoh. |

## Menjalankan secara lokal
Back-end (terminal 1):
```bash
cd sipinjam/backend
python -m venv .venv
.venv\Scripts\activate          # Linux/macOS: source .venv/bin/activate
pip install -r requirements.txt
copy .env.example .env           # Linux/macOS: cp .env.example .env
python app.py                    # http://127.0.0.1:5000
```
Front-end (terminal 2, butuh Node.js 18+):
```bash
cd sipinjam/frontend
npm install
copy .env.example .env           # Linux/macOS: cp .env.example .env
npm run dev                      # http://localhost:8000
```

Akun contoh: `admin@sipinjam.id` / `admin123` (admin) dan `budi@student.telkomuniversity.ac.id` / `budi123` (mahasiswa).
