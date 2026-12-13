"""SiPinjam Lab - back-end REST API (Flask).

Sistem peminjaman alat laboratorium. Entitas: Mahasiswa, Alat, Peminjaman.
Tanpa database: seluruh data disimpan di dict Python dan disalin ke berkas JSON
(data.json) supaya tetap ada setelah proses dimulai ulang (sesuai ketentuan Tugas 9).
Komunikasi dengan front-end memakai protokol HTTP (JSON).
"""
import json
import os
import socket
import threading
import time

from flask import Flask, jsonify, request, send_from_directory
from itsdangerous import BadSignature, SignatureExpired, URLSafeTimedSerializer
from werkzeug.security import check_password_hash, generate_password_hash

from config import get_config

# Seluruh konfigurasi dibaca dari environment variable lewat config.py (Twelve-Factor: III. Config).
CFG = get_config()
FRONT_DIR = CFG.FRONTEND_DIR
DATA_FILE = CFG.DATA_FILE
SECRET_KEY = CFG.SECRET_KEY
TOKEN_TTL = CFG.TOKEN_TTL

app = Flask(__name__, static_folder=None)
app.config.from_object(CFG)
signer = URLSafeTimedSerializer(SECRET_KEY)
lock = threading.Lock()
# Alur status peminjaman: Menunggu -> Dipinjam -> Kembali, atau Menunggu -> Ditolak
STATUSES = ["Menunggu", "Dipinjam", "Kembali", "Ditolak"]


# ---------------------------------------------------------------- data (JSON)
def seed():
    return {
        "mahasiswa": {
            "1": {"id": 1, "name": "Admin Laboratorium", "nim": "-", "email": "admin@sipinjam.id",
                  "phone": "081200000001", "role": "admin",
                  "password": generate_password_hash("admin123")},
            "2": {"id": 2, "name": "Budi Santoso", "nim": "103012400101", "email": "budi@student.telkomuniversity.ac.id",
                  "phone": "081200000002", "role": "mahasiswa",
                  "password": generate_password_hash("budi123")},
            "3": {"id": 3, "name": "Sari Wulandari", "nim": "103012400102", "email": "sari@student.telkomuniversity.ac.id",
                  "phone": "081200000003", "role": "mahasiswa",
                  "password": generate_password_hash("sari123")},
        },
        "alat": {
            "1": {"id": 1, "name": "Laptop", "category": "Komputer", "stock": 5, "total": 5},
            "2": {"id": 2, "name": "Proyektor", "category": "Multimedia", "stock": 2, "total": 3},
            "3": {"id": 3, "name": "Kabel LAN", "category": "Jaringan", "stock": 10, "total": 10},
            "4": {"id": 4, "name": "Router", "category": "Jaringan", "stock": 2, "total": 3},
            "5": {"id": 5, "name": "Raspberry Pi", "category": "IoT", "stock": 6, "total": 6},
            "6": {"id": 6, "name": "Multimeter", "category": "Elektronik", "stock": 4, "total": 4},
        },
        "peminjaman": {
            "1": {"id": 1, "mahasiswa_id": 2, "mahasiswa_name": "Budi Santoso", "alat_id": 2, "alat_name": "Proyektor",
                  "qty": 1, "tgl_pinjam": "2026-11-24", "tgl_kembali": "2026-11-26", "status": "Dipinjam"},
            "2": {"id": 2, "mahasiswa_id": 3, "mahasiswa_name": "Sari Wulandari", "alat_id": 4, "alat_name": "Router",
                  "qty": 1, "tgl_pinjam": "2026-11-25", "tgl_kembali": "2026-11-27", "status": "Dipinjam"},
            "3": {"id": 3, "mahasiswa_id": 2, "mahasiswa_name": "Budi Santoso", "alat_id": 1, "alat_name": "Laptop",
                  "qty": 1, "tgl_pinjam": "2026-11-20", "tgl_kembali": "2026-11-22", "status": "Kembali"},
            "4": {"id": 4, "mahasiswa_id": 3, "mahasiswa_name": "Sari Wulandari", "alat_id": 5, "alat_name": "Raspberry Pi",
                  "qty": 2, "tgl_pinjam": "2026-11-28", "tgl_kembali": "2026-11-30", "status": "Menunggu"},
        },
    }


def load():
    if os.path.exists(DATA_FILE):
        with open(DATA_FILE, encoding="utf-8") as f:
            return json.load(f)
    return seed()


DB = load()


def save():
    tmp = DATA_FILE + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(DB, f, ensure_ascii=False, indent=2)
    os.replace(tmp, DATA_FILE)


def next_id(table):
    return max([int(k) for k in DB[table]] + [0]) + 1


# --------------------------------------------------------------- util / auth
@app.after_request
def add_cors(resp):
    origin = request.headers.get("Origin", "")
    if "*" in CFG.CORS_ORIGINS:
        resp.headers["Access-Control-Allow-Origin"] = "*"
    elif origin in CFG.CORS_ORIGINS:
        resp.headers["Access-Control-Allow-Origin"] = origin
        resp.headers["Vary"] = "Origin"
    resp.headers["Access-Control-Allow-Headers"] = "Content-Type, Authorization"
    resp.headers["Access-Control-Allow-Methods"] = "GET, POST, PUT, DELETE, OPTIONS"
    resp.headers["X-Served-By"] = socket.gethostname()
    return resp


@app.route("/api/<path:_any>", methods=["OPTIONS"])
def preflight(_any):
    return ("", 204)


def err(msg, code=400):
    return jsonify({"error": msg}), code


def current_user():
    head = request.headers.get("Authorization", "")
    if not head.startswith("Bearer "):
        return None
    try:
        uid = signer.loads(head[7:], max_age=TOKEN_TTL)
    except (BadSignature, SignatureExpired):
        return None
    return DB["mahasiswa"].get(str(uid))


def public(u):
    return {k: u[k] for k in ("id", "name", "nim", "email", "phone", "role")}


def need_login(fn):
    def wrap(*a, **kw):
        user = current_user()
        if not user:
            return err("Silakan login terlebih dahulu.", 401)
        return fn(user, *a, **kw)
    wrap.__name__ = fn.__name__
    return wrap


def need_admin(fn):
    def wrap(user, *a, **kw):
        if user["role"] != "admin":
            return err("Hanya admin yang boleh melakukan aksi ini.", 403)
        return fn(user, *a, **kw)
    wrap.__name__ = fn.__name__
    return need_login(wrap)


# ------------------------------------------------------------------- health
@app.get("/api/health")
def health():
    # Dipakai load balancer sebagai health check; juga menunjukkan instance mana yang melayani.
    return jsonify({"status": "ok", "env": CFG.APP_ENV, "instance": socket.gethostname(),
                    "time": time.strftime("%Y-%m-%d %H:%M:%S")})


# --------------------------------------------------------------- auth routes
@app.post("/api/register")
def register():
    d = request.get_json(silent=True) or {}
    name, email = (d.get("name") or "").strip(), (d.get("email") or "").strip().lower()
    pw, phone, nim = d.get("password") or "", (d.get("phone") or "").strip(), (d.get("nim") or "").strip()
    if not name or "@" not in email or len(pw) < 6:
        return err("Nama wajib diisi, email harus valid, dan kata sandi minimal 6 karakter.")
    with lock:
        if any(u["email"] == email for u in DB["mahasiswa"].values()):
            return err("Email sudah terdaftar.", 409)
        uid = next_id("mahasiswa")
        DB["mahasiswa"][str(uid)] = {"id": uid, "name": name, "nim": nim or "-", "email": email, "phone": phone,
                                     "role": "mahasiswa", "password": generate_password_hash(pw)}
        save()
    return jsonify(public(DB["mahasiswa"][str(uid)])), 201


@app.post("/api/login")
def login():
    d = request.get_json(silent=True) or {}
    email, pw = (d.get("email") or "").strip().lower(), d.get("password") or ""
    user = next((u for u in DB["mahasiswa"].values() if u["email"] == email), None)
    if not user or not check_password_hash(user["password"], pw):
        return err("Email atau kata sandi salah.", 401)
    return jsonify({"token": signer.dumps(user["id"]), "user": public(user)})


@app.get("/api/me")
@need_login
def me(user):
    return jsonify(public(user))


# ----------------------------------------------------------- mahasiswa (CRUD)
@app.get("/api/mahasiswa")
@need_admin
def mhs_list(user):
    return jsonify(sorted((public(u) for u in DB["mahasiswa"].values()), key=lambda u: u["id"]))


@app.post("/api/mahasiswa")
@need_admin
def mhs_create(user):
    d = request.get_json(silent=True) or {}
    name, email = (d.get("name") or "").strip(), (d.get("email") or "").strip().lower()
    if not name or "@" not in email:
        return err("Nama wajib diisi dan email harus valid.")
    with lock:
        if any(u["email"] == email for u in DB["mahasiswa"].values()):
            return err("Email sudah terdaftar.", 409)
        uid = next_id("mahasiswa")
        DB["mahasiswa"][str(uid)] = {"id": uid, "name": name, "nim": (d.get("nim") or "-").strip(), "email": email,
                                     "phone": (d.get("phone") or "").strip(), "role": "mahasiswa",
                                     "password": generate_password_hash(d.get("password") or "mahasiswa123")}
        save()
    return jsonify(public(DB["mahasiswa"][str(uid)])), 201


@app.get("/api/mahasiswa/<int:uid>")
@need_admin
def mhs_get(user, uid):
    u = DB["mahasiswa"].get(str(uid))
    return jsonify(public(u)) if u else err("Mahasiswa tidak ditemukan.", 404)


@app.put("/api/mahasiswa/<int:uid>")
@need_admin
def mhs_update(user, uid):
    d = request.get_json(silent=True) or {}
    with lock:
        u = DB["mahasiswa"].get(str(uid))
        if not u:
            return err("Mahasiswa tidak ditemukan.", 404)
        for k in ("name", "nim", "phone"):
            if k in d:
                u[k] = (d[k] or "").strip()
        save()
    return jsonify(public(u))


@app.delete("/api/mahasiswa/<int:uid>")
@need_admin
def mhs_delete(user, uid):
    with lock:
        u = DB["mahasiswa"].get(str(uid))
        if not u:
            return err("Mahasiswa tidak ditemukan.", 404)
        if u["role"] == "admin":
            return err("Akun admin tidak boleh dihapus.", 403)
        if any(p["mahasiswa_id"] == uid and p["status"] in ("Menunggu", "Dipinjam") for p in DB["peminjaman"].values()):
            return err("Mahasiswa masih memiliki peminjaman aktif.", 409)
        del DB["mahasiswa"][str(uid)]
        save()
    return jsonify({"deleted": uid})


# ---------------------------------------------------------------- alat (CRUD)
def read_alat(d, partial=False):
    out = {}
    if "name" in d or not partial:
        out["name"] = (d.get("name") or "").strip()
        if not out["name"]:
            return None, "Nama alat wajib diisi."
    if "stock" in d or not partial:
        try:
            out["stock"] = int(d.get("stock", 0))
        except (TypeError, ValueError):
            return None, "Stok harus berupa angka."
        if out["stock"] < 0:
            return None, "Stok tidak boleh negatif."
    if "category" in d or not partial:
        out["category"] = (d.get("category") or "Lainnya").strip()
    return out, None


@app.get("/api/alat")
@need_login
def alat_list(user):
    q = (request.args.get("q") or "").lower()
    items = [a for a in DB["alat"].values() if q in a["name"].lower() or q in a["category"].lower()]
    return jsonify(sorted(items, key=lambda a: a["id"]))


@app.post("/api/alat")
@need_admin
def alat_create(user):
    data, msg = read_alat(request.get_json(silent=True) or {})
    if msg:
        return err(msg)
    with lock:
        aid = next_id("alat")
        DB["alat"][str(aid)] = dict(data, id=aid, total=data["stock"])
        save()
    return jsonify(DB["alat"][str(aid)]), 201


@app.get("/api/alat/<int:aid>")
@need_login
def alat_get(user, aid):
    a = DB["alat"].get(str(aid))
    return jsonify(a) if a else err("Alat tidak ditemukan.", 404)


@app.put("/api/alat/<int:aid>")
@need_admin
def alat_update(user, aid):
    data, msg = read_alat(request.get_json(silent=True) or {}, partial=True)
    if msg:
        return err(msg)
    with lock:
        a = DB["alat"].get(str(aid))
        if not a:
            return err("Alat tidak ditemukan.", 404)
        a.update(data)
        a["total"] = max(a["total"], a["stock"])
        save()
    return jsonify(a)


@app.delete("/api/alat/<int:aid>")
@need_admin
def alat_delete(user, aid):
    with lock:
        if str(aid) not in DB["alat"]:
            return err("Alat tidak ditemukan.", 404)
        if any(p["alat_id"] == aid and p["status"] in ("Menunggu", "Dipinjam") for p in DB["peminjaman"].values()):
            return err("Alat masih dipakai pada peminjaman aktif.", 409)
        del DB["alat"][str(aid)]
        save()
    return jsonify({"deleted": aid})


# -------------------------------------------------------- peminjaman (CRUD)
def visible(user):
    rows = DB["peminjaman"].values()
    if user["role"] != "admin":
        rows = [p for p in rows if p["mahasiswa_id"] == user["id"]]
    return sorted(rows, key=lambda p: -p["id"])


def own_or_admin(user, pid):
    p = DB["peminjaman"].get(str(pid))
    if not p or (user["role"] != "admin" and p["mahasiswa_id"] != user["id"]):
        return None
    return p


@app.get("/api/peminjaman")
@need_login
def pinjam_list(user):
    rows = visible(user)
    st = request.args.get("status")
    if st:
        rows = [p for p in rows if p["status"] == st]
    return jsonify(rows)


@app.post("/api/peminjaman")
@need_login
def pinjam_create(user):
    # Fitur lintas entitas: Mahasiswa + Alat + Peminjaman (ketersediaan stok diperiksa).
    d = request.get_json(silent=True) or {}
    try:
        aid, qty = int(d.get("alat_id")), int(d.get("qty", 1))
    except (TypeError, ValueError):
        return err("alat_id dan qty harus berupa angka.")
    tgl_pinjam, tgl_kembali = d.get("tgl_pinjam") or "", d.get("tgl_kembali") or ""
    if qty < 1:
        return err("Jumlah minimal 1.")
    if not tgl_pinjam or not tgl_kembali or tgl_kembali < tgl_pinjam:
        return err("Tanggal kembali tidak boleh lebih awal dari tanggal pinjam.")
    # admin dapat mencatatkan peminjaman atas nama mahasiswa lain
    owner = user
    if user["role"] == "admin" and d.get("mahasiswa_id"):
        owner = DB["mahasiswa"].get(str(d["mahasiswa_id"]))
        if not owner:
            return err("Mahasiswa tidak ditemukan.", 404)
    with lock:
        a = DB["alat"].get(str(aid))
        if not a:
            return err("Alat tidak ditemukan.", 404)
        if a["stock"] < qty:
            return err(f"Stok tidak cukup (tersedia {a['stock']}).", 409)
        pid = next_id("peminjaman")
        DB["peminjaman"][str(pid)] = {"id": pid, "mahasiswa_id": owner["id"], "mahasiswa_name": owner["name"],
                                      "alat_id": aid, "alat_name": a["name"], "qty": qty,
                                      "tgl_pinjam": tgl_pinjam, "tgl_kembali": tgl_kembali, "status": "Menunggu"}
        save()
    return jsonify(DB["peminjaman"][str(pid)]), 201


@app.get("/api/peminjaman/<int:pid>")
@need_login
def pinjam_get(user, pid):
    p = own_or_admin(user, pid)
    return jsonify(p) if p else err("Peminjaman tidak ditemukan.", 404)


@app.put("/api/peminjaman/<int:pid>")
@need_login
def pinjam_update(user, pid):
    """Ubah status. Admin: setujui (Dipinjam), tolak (Ditolak), kembalikan (Kembali).
    Mahasiswa: hanya mengembalikan alat miliknya (Kembali)."""
    d = request.get_json(silent=True) or {}
    status = d.get("status")
    if status not in STATUSES:
        return err("Status harus salah satu dari: " + ", ".join(STATUSES))
    with lock:
        p = own_or_admin(user, pid)
        if not p:
            return err("Peminjaman tidak ditemukan.", 404)
        if user["role"] != "admin" and status != "Kembali":
            return err("Mahasiswa hanya boleh mengembalikan alat.", 403)
        a = DB["alat"].get(str(p["alat_id"]))
        if status == "Dipinjam" and p["status"] == "Menunggu":
            if not a or a["stock"] < p["qty"]:
                return err("Stok tidak cukup untuk menyetujui peminjaman ini.", 409)
            a["stock"] -= p["qty"]
        elif status == "Ditolak" and p["status"] == "Menunggu":
            pass
        elif status == "Kembali" and p["status"] == "Dipinjam":
            if a:
                a["stock"] = min(a["total"], a["stock"] + p["qty"])
        elif status != p["status"]:
            return err(f"Status tidak dapat diubah dari {p['status']} ke {status}.", 409)
        p["status"] = status
        save()
    return jsonify(p)


@app.delete("/api/peminjaman/<int:pid>")
@need_login
def pinjam_delete(user, pid):
    with lock:
        p = own_or_admin(user, pid)
        if not p:
            return err("Peminjaman tidak ditemukan.", 404)
        if user["role"] != "admin" and p["status"] != "Menunggu":
            return err("Mahasiswa hanya boleh membatalkan peminjaman yang masih Menunggu.", 403)
        if p["status"] == "Dipinjam":
            a = DB["alat"].get(str(p["alat_id"]))
            if a:
                a["stock"] = min(a["total"], a["stock"] + p["qty"])
        del DB["peminjaman"][str(pid)]
        save()
    return jsonify({"deleted": pid})


# ---------------------------------------------------------------- dashboard
@app.get("/api/summary")
@need_login
def summary(user):
    rows = visible(user)
    by_alat = {}
    for p in rows:
        if p["status"] in ("Dipinjam", "Kembali"):
            by_alat[p["alat_name"]] = by_alat.get(p["alat_name"], 0) + p["qty"]
    return jsonify({
        "total_alat": sum(a["total"] for a in DB["alat"].values()),
        "tersedia": sum(a["stock"] for a in DB["alat"].values()),
        "sedang_dipinjam": sum(p["qty"] for p in rows if p["status"] == "Dipinjam"),
        "menunggu": sum(1 for p in rows if p["status"] == "Menunggu"),
        "total_peminjaman": len(rows),
        "jumlah_mahasiswa": sum(1 for u in DB["mahasiswa"].values() if u["role"] == "mahasiswa"),
        "loans_by_alat": by_alat,
        "recent": rows[:5],
        "instance": socket.gethostname(),
    })


# -------------------------------------------- (opsional) sajikan front-end
@app.get("/")
def root():
    if not CFG.SERVE_FRONTEND:
        return err("Front-end disajikan terpisah.", 404)
    return send_from_directory(FRONT_DIR, "login.html")


@app.get("/<path:path>")
def static_files(path):
    if path.startswith("api/") or not CFG.SERVE_FRONTEND:
        return err("Endpoint tidak ditemukan.", 404)
    return send_from_directory(FRONT_DIR, path)


if __name__ == "__main__":
    print(f"SiPinjam Lab [{CFG.APP_ENV}] berjalan di http://{CFG.HOST}:{CFG.PORT}")
    app.run(host=CFG.HOST, port=CFG.PORT, debug=CFG.DEBUG)
