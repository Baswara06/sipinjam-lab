// Logika dashboard SiPinjam Lab: semua data diambil dari back-end lewat HTTP (fetch).
if (!Api.token()) location.href = "login.html";
const me = Api.user() || {};
const isAdmin = me.role === "admin";
const $ = (id) => document.getElementById(id);
const titles = { home: "Beranda", alat: "Alat", mhs: "Mahasiswa", pinjam: "Peminjaman", profile: "Profil" };
let view = "home";

$("uname").textContent = me.name || "-";
$("urole").textContent = isAdmin ? "Admin" : "Mahasiswa";
$("avatar").textContent = (me.name || "?")[0].toUpperCase();
$("logout").onclick = () => Api.logout();
if (!isAdmin) document.querySelectorAll(".admin-only").forEach((el) => el.classList.add("hidden"));
document.querySelectorAll(".nav-item[data-view]").forEach((el) => (el.onclick = () => go(el.dataset.view)));
$("search").addEventListener("input", () => view === "alat" && renderAlat());

function toast(msg) { const t = $("toast"); t.textContent = msg; t.classList.add("show"); setTimeout(() => t.classList.remove("show"), 2600); }
function openModal(html) { $("modal").innerHTML = html; $("modal-bg").classList.add("show"); }
function closeModal() { $("modal-bg").classList.remove("show"); }
$("modal-bg").addEventListener("click", (e) => e.target === $("modal-bg") && closeModal());

function go(v) {
  view = v;
  document.querySelectorAll(".nav-item[data-view]").forEach((el) => el.classList.toggle("active", el.dataset.view === v));
  $("title").textContent = titles[v];
  $("search").style.display = v === "alat" ? "block" : "none";
  ({ home: renderHome, alat: renderAlat, mhs: renderMhs, pinjam: renderPinjam, profile: renderProfile })[v]();
}

const badge = (s) => `<span class="badge b-${s}">${s}</span>`;
const loanRows = (rows) => rows.map((p) => `<tr><td>#${p.id}</td><td>${esc(p.mahasiswa_name)}</td><td>${esc(p.alat_name)}</td><td>${p.qty}</td><td>${p.tgl_pinjam}</td><td>${badge(p.status)}</td></tr>`).join("") || `<tr><td colspan="6">Belum ada peminjaman.</td></tr>`;

// ------------------------------------------------------------------ Beranda
async function renderHome() {
  const s = await Api.get("/api/summary");
  const max = Math.max(1, ...Object.values(s.loans_by_alat));
  const bars = Object.entries(s.loans_by_alat).sort((a, b) => b[1] - a[1]).slice(0, 5)
    .map(([n, v]) => `<div class="bar-row"><div class="bar-label"><span>${esc(n)}</span><span>${v} unit</span></div><div class="bar"><span style="width:${(v / max) * 100}%"></span></div></div>`).join("") || "Belum ada data peminjaman.";
  $("content").innerHTML = `
    <div class="cards">
      <div class="card stat blue"><div class="label">Total alat tersedia</div><div class="value">${s.tersedia}<small style="font-size:14px;color:var(--muted)"> / ${s.total_alat}</small></div></div>
      <div class="card stat accent"><div class="label">Sedang dipinjam</div><div class="value">${s.sedang_dipinjam}</div></div>
      <div class="card stat green"><div class="label">${isAdmin ? "Menunggu persetujuan" : "Peminjaman saya"}</div><div class="value">${isAdmin ? s.menunggu : s.total_peminjaman}</div></div>
    </div>
    <div class="grid-2">
      <div class="card"><h3>Peminjaman terbaru</h3><table><tr><th>ID</th><th>Mahasiswa</th><th>Alat</th><th>Jml</th><th>Tgl pinjam</th><th>Status</th></tr>${loanRows(s.recent)}</table></div>
      <div class="card"><h3>Grafik alat paling sering dipinjam</h3><div class="bars">${bars}</div></div>
    </div>`;
}

// --------------------------------------------------------------------- Alat
async function renderAlat() {
  const q = $("search").value.trim();
  const items = await Api.get("/api/alat" + (q ? "?q=" + encodeURIComponent(q) : ""));
  const rows = items.map((a) => `<tr><td>${a.id}</td><td>${esc(a.name)}</td><td>${esc(a.category)}</td><td>${a.stock} / ${a.total}</td><td><div class="actions">
    <button class="btn btn-secondary btn-sm" ${a.stock < 1 ? "disabled" : ""} onclick="loanForm(${a.id})">Pinjam Alat</button>
    ${isAdmin ? `<button class="btn btn-ghost btn-sm" onclick="alatForm(${a.id})">Ubah</button><button class="btn btn-danger btn-sm" onclick="deleteAlat(${a.id})">Hapus</button>` : ""}
    </div></td></tr>`).join("") || `<tr><td colspan="5">Alat tidak ditemukan.</td></tr>`;
  $("content").innerHTML = `<div class="card"><div class="toolbar"><h3>Daftar alat laboratorium</h3>${isAdmin ? '<button class="btn btn-primary" onclick="alatForm()">+ Tambah</button>' : ""}</div>
    <table><tr><th>ID</th><th>Nama alat</th><th>Kategori</th><th>Stok</th><th>Aksi</th></tr>${rows}</table></div>`;
}

async function alatForm(id) {
  const a = id ? await Api.get("/api/alat/" + id) : { name: "", category: "", stock: "" };
  openModal(`<h3>${id ? "Ubah" : "Tambah"} alat</h3><div id="malert" class="alert"></div>
    <div class="field"><label>Nama alat</label><input class="input" id="f-name" value="${esc(a.name)}"></div>
    <div class="field"><label>Kategori</label><input class="input" id="f-cat" value="${esc(a.category)}"></div>
    <div class="field"><label>Stok</label><input class="input" id="f-stock" type="number" min="0" value="${a.stock}"></div>
    <div class="actions"><button class="btn btn-primary" onclick="saveAlat(${id || 0})">Simpan</button><button class="btn btn-ghost" onclick="closeModal()">Batal</button></div>`);
}
async function saveAlat(id) {
  const body = { name: $("f-name").value, category: $("f-cat").value, stock: $("f-stock").value };
  try { id ? await Api.put("/api/alat/" + id, body) : await Api.post("/api/alat", body); closeModal(); toast("Alat disimpan."); renderAlat(); }
  catch (e) { showAlert($("malert"), e.message, false); }
}
async function deleteAlat(id) {
  if (!confirm("Hapus alat ini?")) return;
  try { await Api.del("/api/alat/" + id); toast("Alat dihapus."); renderAlat(); } catch (e) { toast(e.message); }
}

// ---------------------------------------------------------------- Mahasiswa
async function renderMhs() {
  const rows = (await Api.get("/api/mahasiswa")).map((m) => `<tr><td>${m.id}</td><td>${esc(m.name)}</td><td>${esc(m.nim)}</td><td>${esc(m.email)}</td><td>${m.role}</td>
    <td><div class="actions"><button class="btn btn-ghost btn-sm" onclick="mhsForm(${m.id})">Ubah</button>
    ${m.role === "admin" ? "" : `<button class="btn btn-danger btn-sm" onclick="deleteMhs(${m.id})">Hapus</button>`}</div></td></tr>`).join("");
  $("content").innerHTML = `<div class="card"><div class="toolbar"><h3>Data mahasiswa</h3><button class="btn btn-primary" onclick="mhsForm()">+ Tambah</button></div>
    <table><tr><th>ID</th><th>Nama</th><th>NIM</th><th>Email</th><th>Peran</th><th>Aksi</th></tr>${rows}</table></div>`;
}
async function mhsForm(id) {
  const m = id ? await Api.get("/api/mahasiswa/" + id) : { name: "", nim: "", email: "", phone: "" };
  openModal(`<h3>${id ? "Ubah" : "Tambah"} mahasiswa</h3><div id="malert" class="alert"></div>
    <div class="field"><label>Nama</label><input class="input" id="f-name" value="${esc(m.name)}"></div>
    <div class="field"><label>NIM</label><input class="input" id="f-nim" value="${esc(m.nim)}"></div>
    <div class="field"><label>Email</label><input class="input" id="f-email" value="${esc(m.email)}" ${id ? "disabled" : ""}></div>
    <div class="field"><label>Telepon</label><input class="input" id="f-phone" value="${esc(m.phone || "")}"></div>
    <div class="actions"><button class="btn btn-primary" onclick="saveMhs(${id || 0})">Simpan</button><button class="btn btn-ghost" onclick="closeModal()">Batal</button></div>`);
}
async function saveMhs(id) {
  const body = { name: $("f-name").value, nim: $("f-nim").value, email: $("f-email").value, phone: $("f-phone").value };
  try { id ? await Api.put("/api/mahasiswa/" + id, body) : await Api.post("/api/mahasiswa", body); closeModal(); toast("Data mahasiswa disimpan."); renderMhs(); }
  catch (e) { showAlert($("malert"), e.message, false); }
}
async function deleteMhs(id) {
  if (!confirm("Hapus mahasiswa ini?")) return;
  try { await Api.del("/api/mahasiswa/" + id); toast("Mahasiswa dihapus."); renderMhs(); } catch (e) { toast(e.message); }
}

// -------------------------------------------------------------- Peminjaman
async function renderPinjam() {
  const rows = (await Api.get("/api/peminjaman")).map((p) => `<tr><td>#${p.id}</td><td>${esc(p.mahasiswa_name)}</td><td>${esc(p.alat_name)}</td><td>${p.qty}</td><td>${p.tgl_pinjam}</td><td>${p.tgl_kembali}</td><td>${badge(p.status)}</td>
    <td><div class="actions">
    ${isAdmin && p.status === "Menunggu" ? `<button class="btn btn-primary btn-sm" onclick="setStatus(${p.id}, 'Dipinjam')">Setujui</button><button class="btn btn-danger btn-sm" onclick="setStatus(${p.id}, 'Ditolak')">Tolak</button>` : ""}
    ${p.status === "Dipinjam" ? `<button class="btn btn-ghost btn-sm" onclick="setStatus(${p.id}, 'Kembali')">Kembalikan</button>` : ""}
    ${isAdmin || p.status === "Menunggu" ? `<button class="btn btn-ghost btn-sm" onclick="deletePinjam(${p.id})">Hapus</button>` : ""}
    </div></td></tr>`).join("") || `<tr><td colspan="8">Belum ada peminjaman.</td></tr>`;
  $("content").innerHTML = `<div class="card"><div class="toolbar"><h3>Data peminjaman</h3><button class="btn btn-secondary" onclick="loanForm()">+ Peminjaman</button></div>
    <table><tr><th>ID</th><th>Mahasiswa</th><th>Alat</th><th>Jml</th><th>Pinjam</th><th>Kembali</th><th>Status</th><th>Aksi</th></tr>${rows}</table></div>`;
}
async function setStatus(id, status) { try { await Api.put("/api/peminjaman/" + id, { status }); toast("Status diperbarui."); renderPinjam(); } catch (e) { toast(e.message); } }
async function deletePinjam(id) { if (!confirm("Hapus peminjaman ini?")) return; try { await Api.del("/api/peminjaman/" + id); toast("Peminjaman dihapus."); renderPinjam(); } catch (e) { toast(e.message); } }

async function loanForm(aid) {
  const [alat, mhs] = await Promise.all([Api.get("/api/alat"), isAdmin ? Api.get("/api/mahasiswa") : Promise.resolve([])]);
  const today = new Date().toISOString().slice(0, 10);
  const next = new Date(Date.now() + 2 * 864e5).toISOString().slice(0, 10);
  openModal(`<h3>Form peminjaman</h3><div id="malert" class="alert"></div>
    <div class="field"><label>Nama mahasiswa</label>${isAdmin
      ? `<select class="input" id="f-mhs">${mhs.filter((m) => m.role === "mahasiswa").map((m) => `<option value="${m.id}">${esc(m.name)} (${esc(m.nim)})</option>`).join("")}</select>`
      : `<input class="input" value="${esc(me.name)}" disabled>`}</div>
    <div class="field"><label>Pilih alat</label><select class="input" id="f-alat">${alat.map((a) => `<option value="${a.id}" ${a.id === aid ? "selected" : ""} ${a.stock < 1 ? "disabled" : ""}>${esc(a.name)} (stok ${a.stock})</option>`).join("")}</select></div>
    <div class="field"><label>Jumlah</label><input class="input" id="f-qty" type="number" min="1" value="1"></div>
    <div class="field"><label>Tanggal pinjam</label><input class="input" id="f-tp" type="date" value="${today}"></div>
    <div class="field"><label>Tanggal kembali</label><input class="input" id="f-tk" type="date" value="${next}"></div>
    <div class="actions"><button class="btn btn-primary" onclick="saveLoan()">Simpan</button><button class="btn btn-danger" onclick="closeModal()">Batal</button></div>`);
}
async function saveLoan() {
  const body = { alat_id: $("f-alat").value, qty: $("f-qty").value, tgl_pinjam: $("f-tp").value, tgl_kembali: $("f-tk").value };
  if (isAdmin) body.mahasiswa_id = $("f-mhs").value;
  try { await Api.post("/api/peminjaman", body); closeModal(); toast("Peminjaman diajukan."); go("pinjam"); }
  catch (e) { showAlert($("malert"), e.message, false); }
}

// ------------------------------------------------------------------- Profil
async function renderProfile() {
  const [u, s] = await Promise.all([Api.get("/api/me"), Api.get("/api/summary")]);
  $("content").innerHTML = `<div class="card" style="max-width:520px"><h3>Profil saya</h3>
    <p><b>Nama:</b> ${esc(u.name)}</p><p><b>NIM:</b> ${esc(u.nim)}</p><p><b>Email:</b> ${esc(u.email)}</p><p><b>Telepon:</b> ${esc(u.phone || "-")}</p><p><b>Peran:</b> ${u.role}</p>
    <p style="margin-top:14px;color:var(--muted)">Dilayani oleh server: <b>${esc(s.instance)}</b></p></div>`;
}

go("home");
