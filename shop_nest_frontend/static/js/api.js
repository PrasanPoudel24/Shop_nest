const API = "/api";

// Token storage
const tokens = {
  get access() { return localStorage.getItem("access"); },
  get refresh() { return localStorage.getItem("refresh"); },
  set({ access, refresh }) {
    if (access) localStorage.setItem("access", access);
    if (refresh) localStorage.setItem("refresh", refresh);
  },
  clear() {
    localStorage.removeItem("access");
    localStorage.removeItem("refresh");
  },
};

// Swap the refresh token for a new access token
async function refreshAccess() {
  if (!tokens.refresh) return false;
  try {
    const res = await fetch(`${API}/auth/refresh/`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refresh: tokens.refresh }),
    });
    if (!res.ok) { tokens.clear(); return false; }
    tokens.set(await res.json());   // saves the new access AND the rotated refresh
    return true;
  } catch {
    return false;
  }
}

// One function for every API call
async function api(path, { method = "GET", body, auth = true } = {}, retry = true) {
  const headers = { "Content-Type": "application/json" };
  if (auth && tokens.access) headers.Authorization = `Bearer ${tokens.access}`;

  const res = await fetch(`${API}${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });

  // Access token expired: refresh once, then repeat the request
  if (res.status === 401 && auth && retry && (await refreshAccess())) {
    return api(path, { method, body, auth }, false);
  }

  const data = [204, 205].includes(res.status) ? null : await res.json().catch(() => null);
  if (!res.ok) throw { status: res.status, data };
  return data;
}

// Show your API's validation errors under the right inputs
function showErrors(form, err) {
  form.querySelectorAll(".error").forEach((el) => (el.textContent = ""));
  const box = form.querySelector(".form-error");
  box.textContent = "";

  if (!err.data) {
    box.textContent = "Cannot reach the server.";
    return;
  }
  for (const [field, msgs] of Object.entries(err.data)) {
    const text = Array.isArray(msgs) ? msgs.join(" ") : msgs;
    const el = form.querySelector(`[data-error="${field}"]`);
    if (el) el.textContent = text;
    else box.textContent = text;     // e.g. {"detail": "..."} goes to the general box
  }
}