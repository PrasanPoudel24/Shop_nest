const $ = (id) => document.getElementById(id);

function esc(text) {
  const d = document.createElement("div");
  d.textContent = text ?? "";
  return d.innerHTML;
}
function money(v) { return "Rs. " + Number(v).toLocaleString("en-IN", { minimumFractionDigits: 0 }); }

let toastTimer;
function toast(text, bad = false) {
  const t = $("toast");
  t.textContent = text;
  t.classList.toggle("bad", bad);
  t.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove("show"), 3000);
}

function orderHTML(o) {
  return `
    <article class="order">
      <div class="order-head">
        <div><strong>Order</strong>
          <span class="order-date"> · ${new Date(o.created_at).toLocaleString()}</span></div>
        <span class="status ${esc(o.status)}">${esc(o.status)}</span>
      </div>
      <div class="order-items">
        ${o.items.map((i) => `<div><span>${esc(i.product_name)} × ${i.quantity}</span><span>${money(i.line_total)}</span></div>`).join("")}
        <div><span>Shipping</span><span>${Number(o.shipping_fee) ? money(o.shipping_fee) : "Free"}</span></div>
        <div class="order-total-row"><span>Total</span><span>${money(o.total)}</span></div>
      </div>
      <p class="order-meta">
        ${esc(o.full_name)}, ${esc(o.address)}, ${esc(o.city)} · ${esc(o.phone)}<br>
        Payment: ${o.payment_method === "cod" ? "Cash on delivery" : esc(o.payment_method)}
        ${o.is_paid ? " · Paid" : ""}
      </p>
      ${o.status === "pending"
        ? `<button class="btn-danger cancel-order" data-cancel="${o.id}">Cancel order</button>`
        : ""}
    </article>`;
}

let orderToCancel = null;

async function load() {
  if (!tokens.access) { location.href = "/login/?next=/orders/"; return; }

  const placed = new URLSearchParams(location.search).get("placed");
  if (placed) $("banner").innerHTML = `<div class="banner">Your order was placed. Thank you!</div>`;

  try {
    const data = await api("/orders/");
    $("list").innerHTML = data.results.length
      ? data.results.map(orderHTML).join("")
      : '<div class="empty">No orders yet. <a href="/" style="color:var(--brand)">Start shopping</a></div>';
  } catch (err) {
    if (err.status === 401) { tokens.clear(); location.href = "/login/?next=/orders/"; return; }
    $("list").innerHTML = '<div class="empty">Could not load your orders.</div>';
  }
}

$("list").onclick = (e) => {
  const btn = e.target.closest("[data-cancel]");
  if (!btn) return;
  orderToCancel = btn;
  $("cancel-confirm").showModal();
};

$("keep-order").onclick = () => {
  orderToCancel = null;
  $("cancel-confirm").close();
};

$("cancel-confirm").addEventListener("cancel", () => {
  orderToCancel = null;
});

$("confirm-cancel-order").onclick = async () => {
  if (!orderToCancel) return;
  const btn = orderToCancel;
  const orderId = btn.dataset.cancel;
  orderToCancel = null;
  $("cancel-confirm").close();
  btn.disabled = true;
  try {
    await api(`/orders/${orderId}/cancel/`, { method: "POST" });
    toast("Order cancelled.");
    load();
  } catch (err) {
    toast((err.data && err.data.detail) || "Could not cancel.", true);
    btn.disabled = false;
  }
};

load();