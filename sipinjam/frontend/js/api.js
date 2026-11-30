// Pembungkus fetch (HTTP + JSON) dan fungsi bantu bersama.
const Api = {
  token: () => localStorage.getItem("sp_token"),
  user: () => JSON.parse(localStorage.getItem("sp_user") || "null"),
  async call(method, path, body) {
    const headers = { "Content-Type": "application/json" };
    if (Api.token()) headers.Authorization = "Bearer " + Api.token();
    const res = await fetch(window.API_BASE + path, { method, headers, body: body ? JSON.stringify(body) : undefined });
    const data = await res.json().catch(() => ({}));
    if (res.status === 401 && !path.startsWith("/api/login")) { Api.logout(); }
    if (!res.ok) throw new Error(data.error || "Terjadi kesalahan (" + res.status + ")");
    return data;
  },
  get: (p) => Api.call("GET", p),
  post: (p, b) => Api.call("POST", p, b),
  put: (p, b) => Api.call("PUT", p, b),
  del: (p) => Api.call("DELETE", p),
  logout() { localStorage.removeItem("sp_token"); localStorage.removeItem("sp_user"); location.href = "login.html"; },
};
const rupiah = (n) => "Rp " + Number(n).toLocaleString("id-ID");
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
function showAlert(el, msg, ok) { el.textContent = msg; el.className = "alert show " + (ok ? "alert-ok" : "alert-error"); }
