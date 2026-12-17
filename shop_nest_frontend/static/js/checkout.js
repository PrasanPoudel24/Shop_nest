const $ = (id) => document.getElementById(id);

function esc(text) {
  const d = document.createElement("div");
  d.textContent = text ?? "";
  return d.innerHTML;
}
function money(v) { return "Rs. " + Number(v).toLocaleString("en-IN", { minimumFractionDigits: 0 }); }

// display only: the server calculates the real shipping and total
const FREE_OVER = 5000, SHIPPING = 100;

function renderSummary(cart) {
  const subtotal = Number(cart.total);
  const shipping = subtotal >= FREE_OVER ? 0 : SHIPPING;
  $("summary").innerHTML = `
    <h2>Order summary</h2>
    ${cart.items.map((i) => `
      <div class="sum-row"><span>${esc(i.product.name)} × ${i.quantity}</span><span>${money(i.line_total)}</span></div>`).join("")}
    <div class="sum-row" style="border-top:1px solid var(--line);padding-top:.6rem"><span>Subtotal</span><span>${money(subtotal)}</span></div>
    <div class="sum-row"><span>Shipping</span><span>${shipping ? money(shipping) : "Free"}</span></div>
    <div class="sum-row total"><span>Total</span><span>${money(subtotal + shipping)}</span></div>`;
}

async function load() {
  if (!tokens.access) { location.href = "/login/?next=/checkout/"; return; }
  try {
    const [cart, me] = await Promise.all([api("/cart/"), api("/auth/me/")]);
    if (!cart.items.length) { location.href = "/cart/"; return; }
    $("full_name").value = me.username;
    $("phone").value = me.phone || "";
    renderSummary(cart);
  } catch {
    tokens.clear();
    location.href = "/login/?next=/checkout/";
  }
}

const form = $("form");
form.addEventListener("submit", async (e) => {
  e.preventDefault();
  const btn = $("place");
  btn.disabled = true;
  try {
    const order = await api("/orders/checkout/", {
      method: "POST",
      body: {
        full_name: form.full_name.value.trim(),
        phone: form.phone.value.trim(),
        address: form.address.value.trim(),
        city: form.city.value.trim(),
        payment_method: form.payment_method.value,
      },
    });
    location.href = "/orders/?placed=" + order.id;
    return;
  } catch (err) {
    if (err.status === 401) { tokens.clear(); location.href = "/login/?next=/checkout/"; return; }
    showErrors(form, err);
  }
  btn.disabled = false;
});

load();