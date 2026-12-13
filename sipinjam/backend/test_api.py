"""Uji sederhana API SiPinjam Lab. Jalankan: python test_api.py"""
import os
import tempfile

os.environ["APP_ENV"] = "testing"
os.environ["DATA_FILE"] = os.path.join(tempfile.mkdtemp(), "data.json")
import app as lab  # noqa: E402

c = lab.app.test_client()


def tok(email, pw):
    r = c.post("/api/login", json={"email": email, "password": pw})
    assert r.status_code == 200, r.get_data(as_text=True)
    return {"Authorization": "Bearer " + r.get_json()["token"]}


assert c.get("/api/health").get_json()["status"] == "ok"
assert c.get("/api/alat").status_code == 401                      # wajib login
assert c.post("/api/login", json={"email": "x@y.z", "password": "salah"}).status_code == 401

# register + login mahasiswa baru
assert c.post("/api/register", json={"name": "Dina", "nim": "103012400999", "email": "dina@mail.com", "password": "rahasia1"}).status_code == 201
assert c.post("/api/register", json={"name": "Dina", "email": "dina@mail.com", "password": "rahasia1"}).status_code == 409
mhs, admin = tok("dina@mail.com", "rahasia1"), tok("admin@sipinjam.id", "admin123")

# CRUD alat (admin)
assert c.post("/api/alat", json={"name": "Osiloskop", "stock": 2}, headers=mhs).status_code == 403
r = c.post("/api/alat", json={"name": "Osiloskop", "category": "Elektronik", "stock": 2}, headers=admin)
assert r.status_code == 201
aid = r.get_json()["id"]
assert c.put(f"/api/alat/{aid}", json={"category": "Pengukuran"}, headers=admin).get_json()["category"] == "Pengukuran"
assert c.get(f"/api/alat/{aid}", headers=mhs).get_json()["name"] == "Osiloskop"
assert any(a["id"] == aid for a in c.get("/api/alat?q=osilos", headers=mhs).get_json())

# CRUD mahasiswa (admin)
assert c.get("/api/mahasiswa", headers=mhs).status_code == 403
r = c.post("/api/mahasiswa", json={"name": "Eko", "nim": "103012400888", "email": "eko@mail.com"}, headers=admin)
assert r.status_code == 201
eid = r.get_json()["id"]
assert c.put(f"/api/mahasiswa/{eid}", json={"phone": "0812"}, headers=admin).get_json()["phone"] == "0812"

# peminjaman: fitur lintas entitas (Mahasiswa + Alat + Peminjaman)
body = {"alat_id": aid, "qty": 2, "tgl_pinjam": "2026-12-01", "tgl_kembali": "2026-12-03"}
r = c.post("/api/peminjaman", json=body, headers=mhs)
assert r.status_code == 201 and r.get_json()["status"] == "Menunggu"
pid = r.get_json()["id"]
assert c.get(f"/api/alat/{aid}", headers=mhs).get_json()["stock"] == 2           # stok belum berubah sebelum disetujui
assert c.post("/api/peminjaman", json=dict(body, qty=99), headers=mhs).status_code == 409
assert c.post("/api/peminjaman", json=dict(body, tgl_kembali="2026-11-01"), headers=mhs).status_code == 400
assert c.put(f"/api/peminjaman/{pid}", json={"status": "Dipinjam"}, headers=mhs).status_code == 403
assert c.put(f"/api/peminjaman/{pid}", json={"status": "Dipinjam"}, headers=admin).get_json()["status"] == "Dipinjam"
assert c.get(f"/api/alat/{aid}", headers=mhs).get_json()["stock"] == 0           # stok berkurang setelah disetujui
assert c.delete(f"/api/alat/{aid}", headers=admin).status_code == 409             # alat sedang dipinjam
assert c.put(f"/api/peminjaman/{pid}", json={"status": "Kembali"}, headers=mhs).get_json()["status"] == "Kembali"
assert c.get(f"/api/alat/{aid}", headers=mhs).get_json()["stock"] == 2           # stok kembali setelah pengembalian
assert c.put(f"/api/peminjaman/{pid}", json={"status": "Dipinjam"}, headers=admin).status_code == 409

# tolak peminjaman dan hapus
r2 = c.post("/api/peminjaman", json=dict(body, qty=1), headers=mhs).get_json()
assert c.put(f"/api/peminjaman/{r2['id']}", json={"status": "Ditolak"}, headers=admin).get_json()["status"] == "Ditolak"
assert c.delete(f"/api/peminjaman/{pid}", headers=admin).status_code == 200
assert c.get(f"/api/peminjaman/{pid}", headers=mhs).status_code == 404

# ringkasan dashboard, hapus alat dan mahasiswa
s = c.get("/api/summary", headers=admin).get_json()
assert s["total_alat"] > 0 and s["jumlah_mahasiswa"] >= 4
assert c.delete(f"/api/alat/{aid}", headers=admin).status_code == 200
assert c.delete(f"/api/mahasiswa/{eid}", headers=admin).status_code == 200
assert c.delete("/api/mahasiswa/1", headers=admin).status_code == 403
print("SEMUA UJI LULUS")
