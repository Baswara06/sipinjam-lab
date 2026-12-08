// Mode demo SiPinjam Lab (Tugas 12 - PaaS Vercel).
// Vercel hanya menyajikan front-end statis, jadi back-end Flask diganti tiruan (mock) yang berjalan di browser.
// Endpoint dan aturan bisnisnya sama dengan backend/app.py; data disimpan di localStorage pengunjung.
const MockApi = (() => {
  const KEY = "sp_demo_db";
  const STATUSES = ["Menunggu", "Dipinjam", "Kembali", "Ditolak"];
  const seed = () => ({
    mahasiswa: [
      { id: 1, name: "Admin Laboratorium", nim: "-", email: "admin@sipinjam.id", phone: "081200000001", role: "admin", password: "admin123" },
      { id: 2, name: "Budi Santoso", nim: "103012400101", email: "budi@student.telkomuniversity.ac.id", phone: "081200000002", role: "mahasiswa", password: "budi123" },
      { id: 3, name: "Sari Wulandari", nim: "103012400102", email: "sari@student.telkomuniversity.ac.id", phone: "081200000003", role: "mahasiswa", password: "sari123" },
    ],
    alat: [
      { id: 1, name: "Laptop", category: "Komputer", stock: 5, total: 5 },
      { id: 2, name: "Proyektor", category: "Multimedia", stock: 2, total: 3 },
      { id: 3, name: "Kabel LAN", category: "Jaringan", stock: 10, total: 10 },
      { id: 4, name: "Router", category: "Jaringan", stock: 2, total: 3 },
      { id: 5, name: "Raspberry Pi", category: "IoT", stock: 6, total: 6 },
      { id: 6, name: "Multimeter", category: "Elektronik", stock: 4, total: 4 },
    ],
    peminjaman: [
      { id: 1, mahasiswa_id: 2, mahasiswa_name: "Budi Santoso", alat_id: 2, alat_name: "Proyektor", qty: 1, tgl_pinjam: "2026-11-24", tgl_kembali: "2026-11-26", status: "Dipinjam" },
      { id: 2, mahasiswa_id: 3, mahasiswa_name: "Sari Wulandari", alat_id: 4, alat_name: "Router", qty: 1, tgl_pinjam: "2026-11-25", tgl_kembali: "2026-11-27", status: "Dipinjam" },
      { id: 3, mahasiswa_id: 2, mahasiswa_name: "Budi Santoso", alat_id: 1, alat_name: "Laptop", qty: 1, tgl_pinjam: "2026-11-20", tgl_kembali: "2026-11-22", status: "Kembali" },
      { id: 4, mahasiswa_id: 3, mahasiswa_name: "Sari Wulandari", alat_id: 5, alat_name: "Raspberry Pi", qty: 2, tgl_pinjam: "2026-11-28", tgl_kembali: "2026-11-30", status: "Menunggu" },
    ],
  });
  let db;
  try { db = JSON.parse(localStorage.getItem(KEY)) || seed(); } catch { db = seed(); }
  const save = () => localStorage.setItem(KEY, JSON.stringify(db));
  const nextId = (t) => Math.max(0, ...db[t].map((r) => r.id)) + 1;
  const pub = (u) => ({ id: u.id, name: u.name, nim: u.nim, email: u.email, phone: u.phone, role: u.role });
  class HttpError extends Error { constructor(msg, status) { super(msg); this.status = status; } }
  const fail = (msg, status = 400) => { throw new HttpError(msg, status); };

  function currentUser(token) {
    const m = /^demo-(\d+)$/.exec(token || "");
    return m ? db.mahasiswa.find((u) => u.id === +m[1]) : null;
  }
  const needLogin = (u) => u || fail("Silakan login terlebih dahulu.", 401);
  const needAdmin = (u) => { needLogin(u); if (u.role !== "admin") fail("Hanya admin yang boleh melakukan aksi ini.", 403); return u; };
  const visible = (u) => db.peminjaman.filter((p) => u.role === "admin" || p.mahasiswa_id === u.id).sort((a, b) => b.id - a.id);
  const ownOrAdmin = (u, id) => db.peminjaman.find((p) => p.id === id && (u.role === "admin" || p.mahasiswa_id === u.id));

  function route(method, url, body, token) {
    const [path, qs] = url.split("?");
    const q = new URLSearchParams(qs || "");
    const seg = path.replace(/^\/api\//, "").split("/");
    const res = seg[0], id = seg[1] !== undefined ? +seg[1] : null;
    const user = currentUser(token);
    const d = body || {};

    if (res === "health") return { status: "ok", instance: "vercel-demo (browser)", time: new Date().toISOString() };
    if (res === "login") {
      const u = db.mahasiswa.find((x) => x.email === String(d.email || "").trim().toLowerCase());
      if (!u || u.password !== d.password) fail("Email atau kata sandi salah.", 401);
      return { token: "demo-" + u.id, user: pub(u) };
    }
    if (res === "register") {
      const name = String(d.name || "").trim(), email = String(d.email || "").trim().toLowerCase();
      if (!name || !email.includes("@") || String(d.password || "").length < 6) fail("Nama wajib diisi, email harus valid, dan kata sandi minimal 6 karakter.");
      if (db.mahasiswa.some((u) => u.email === email)) fail("Email sudah terdaftar.", 409);
      const u = { id: nextId("mahasiswa"), name, nim: String(d.nim || "").trim() || "-", email, phone: String(d.phone || "").trim(), role: "mahasiswa", password: d.password };
      db.mahasiswa.push(u); save(); return pub(u);
    }
    if (res === "me") return pub(needLogin(user));

    if (res === "mahasiswa") {
      needAdmin(user);
      if (id === null && method === "GET") return db.mahasiswa.map(pub);
      if (id === null && method === "POST") {
        const name = String(d.name || "").trim(), email = String(d.email || "").trim().toLowerCase();
        if (!name || !email.includes("@")) fail("Nama wajib diisi dan email harus valid.");
        if (db.mahasiswa.some((u) => u.email === email)) fail("Email sudah terdaftar.", 409);
        const u = { id: nextId("mahasiswa"), name, nim: String(d.nim || "-").trim(), email, phone: String(d.phone || "").trim(), role: "mahasiswa", password: d.password || "mahasiswa123" };
        db.mahasiswa.push(u); save(); return pub(u);
      }
      const u = db.mahasiswa.find((x) => x.id === id) || fail("Mahasiswa tidak ditemukan.", 404);
      if (method === "GET") return pub(u);
      if (method === "PUT") { ["name", "nim", "phone"].forEach((k) => k in d && (u[k] = String(d[k] || "").trim())); save(); return pub(u); }
      if (method === "DELETE") {
        if (u.role === "admin") fail("Akun admin tidak boleh dihapus.", 403);
        if (db.peminjaman.some((p) => p.mahasiswa_id === id && ["Menunggu", "Dipinjam"].includes(p.status))) fail("Mahasiswa masih memiliki peminjaman aktif.", 409);
        db.mahasiswa = db.mahasiswa.filter((x) => x.id !== id); save(); return { deleted: id };
      }
    }

    if (res === "alat") {
      needLogin(user);
      const read = (partial) => {
        const out = {};
        if ("name" in d || !partial) { out.name = String(d.name || "").trim(); if (!out.name) fail("Nama alat wajib diisi."); }
        if ("stock" in d || !partial) { out.stock = parseInt(d.stock ?? 0, 10); if (isNaN(out.stock)) fail("Stok harus berupa angka."); if (out.stock < 0) fail("Stok tidak boleh negatif."); }
        if ("category" in d || !partial) out.category = String(d.category || "Lainnya").trim();
        return out;
      };
      if (id === null && method === "GET") {
        const s = (q.get("q") || "").toLowerCase();
        return db.alat.filter((a) => a.name.toLowerCase().includes(s) || a.category.toLowerCase().includes(s));
      }
      if (id === null && method === "POST") { needAdmin(user); const a = { ...read(false), id: nextId("alat") }; a.total = a.stock; db.alat.push(a); save(); return a; }
      const a = db.alat.find((x) => x.id === id) || fail("Alat tidak ditemukan.", 404);
      if (method === "GET") return a;
      needAdmin(user);
      if (method === "PUT") { Object.assign(a, read(true)); a.total = Math.max(a.total, a.stock); save(); return a; }
      if (method === "DELETE") {
        if (db.peminjaman.some((p) => p.alat_id === id && ["Menunggu", "Dipinjam"].includes(p.status))) fail("Alat masih dipakai pada peminjaman aktif.", 409);
        db.alat = db.alat.filter((x) => x.id !== id); save(); return { deleted: id };
      }
    }

    if (res === "peminjaman") {
      needLogin(user);
      if (id === null && method === "GET") { const st = q.get("status"); return visible(user).filter((p) => !st || p.status === st); }
      if (id === null && method === "POST") {
        const aid = parseInt(d.alat_id, 10), qty = parseInt(d.qty ?? 1, 10);
        if (isNaN(aid) || isNaN(qty)) fail("alat_id dan qty harus berupa angka.");
        if (qty < 1) fail("Jumlah minimal 1.");
        if (!d.tgl_pinjam || !d.tgl_kembali || d.tgl_kembali < d.tgl_pinjam) fail("Tanggal kembali tidak boleh lebih awal dari tanggal pinjam.");
        let owner = user;
        if (user.role === "admin" && d.mahasiswa_id) owner = db.mahasiswa.find((u) => u.id === +d.mahasiswa_id) || fail("Mahasiswa tidak ditemukan.", 404);
        const a = db.alat.find((x) => x.id === aid) || fail("Alat tidak ditemukan.", 404);
        if (a.stock < qty) fail(`Stok tidak cukup (tersedia ${a.stock}).`, 409);
        const p = { id: nextId("peminjaman"), mahasiswa_id: owner.id, mahasiswa_name: owner.name, alat_id: aid, alat_name: a.name, qty, tgl_pinjam: d.tgl_pinjam, tgl_kembali: d.tgl_kembali, status: "Menunggu" };
        db.peminjaman.push(p); save(); return p;
      }
      const p = ownOrAdmin(user, id) || fail("Peminjaman tidak ditemukan.", 404);
      if (method === "GET") return p;
      const a = db.alat.find((x) => x.id === p.alat_id);
      if (method === "PUT") {
        const s = d.status;
        if (!STATUSES.includes(s)) fail("Status harus salah satu dari: " + STATUSES.join(", "));
        if (user.role !== "admin" && s !== "Kembali") fail("Mahasiswa hanya boleh mengembalikan alat.", 403);
        if (s === "Dipinjam" && p.status === "Menunggu") { if (!a || a.stock < p.qty) fail("Stok tidak cukup untuk menyetujui peminjaman ini.", 409); a.stock -= p.qty; }
        else if (s === "Ditolak" && p.status === "Menunggu") { /* tidak mengubah stok */ }
        else if (s === "Kembali" && p.status === "Dipinjam") { if (a) a.stock = Math.min(a.total, a.stock + p.qty); }
        else if (s !== p.status) fail(`Status tidak dapat diubah dari ${p.status} ke ${s}.`, 409);
        p.status = s; save(); return p;
      }
      if (method === "DELETE") {
        if (user.role !== "admin" && p.status !== "Menunggu") fail("Mahasiswa hanya boleh membatalkan peminjaman yang masih Menunggu.", 403);
        if (p.status === "Dipinjam" && a) a.stock = Math.min(a.total, a.stock + p.qty);
        db.peminjaman = db.peminjaman.filter((x) => x.id !== id); save(); return { deleted: id };
      }
    }

    if (res === "summary") {
      needLogin(user);
      const rows = visible(user), byAlat = {};
      rows.filter((p) => ["Dipinjam", "Kembali"].includes(p.status)).forEach((p) => (byAlat[p.alat_name] = (byAlat[p.alat_name] || 0) + p.qty));
      const sum = (arr, f) => arr.reduce((t, x) => t + f(x), 0);
      return {
        total_alat: sum(db.alat, (a) => a.total), tersedia: sum(db.alat, (a) => a.stock),
        sedang_dipinjam: sum(rows.filter((p) => p.status === "Dipinjam"), (p) => p.qty),
        menunggu: rows.filter((p) => p.status === "Menunggu").length, total_peminjaman: rows.length,
        jumlah_mahasiswa: db.mahasiswa.filter((u) => u.role === "mahasiswa").length,
        loans_by_alat: byAlat, recent: rows.slice(0, 5), instance: "vercel-demo (browser)",
      };
    }
    fail("Endpoint tidak ditemukan.", 404);
  }

  return {
    // Meniru fetch: mengembalikan { status, data } setelah jeda singkat seperti jaringan.
    async request(method, path, body, token) {
      await new Promise((r) => setTimeout(r, 120));
      try {
        const data = JSON.parse(JSON.stringify(route(method, path, body, token)));
        return { status: method === "POST" && !/login/.test(path) ? 201 : 200, data };
      } catch (e) {
        if (e instanceof HttpError) return { status: e.status, data: { error: e.message } };
        throw e;
      }
    },
    reset() { db = seed(); save(); },
  };
})();
