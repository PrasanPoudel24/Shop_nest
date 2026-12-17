const $ = (id) => document.getElementById(id);

function esc(text) {
  const d = document.createElement("div");
  d.textContent = text ?? "";
  return d.innerHTML;
}

function money(value) {
  return "Rs. " + Number(value).toLocaleString("en-IN", { minimumFractionDigits: 0 });
}

let toastTimer;
function toast(text, bad = false) {
  const t = $("toast");
  t.textContent = text;
  t.classList.toggle("bad", bad);
  t.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove("show"), 3000);
}

function lineHTML(it) {
  const p = it.product;
  const img = p.primary_image
    ? `<img src="${esc(p.primary_image)}" alt="${esc(p.name)}">`
    : '<div class="noimg">No image</div>';
  return `
    <div class="line" data-id="${it.id}">
      <a href="/product/${esc(p.slug)}/">${img}</a>
      <div>
        <a class="name" href="/product/${esc(p.slug)}/">${esc(p.name)}</a>
        <div class="unit">${money(p.price)} each</div>
        <div class="qty">
          <button data-act="dec" ${it.quantity <= 1 ? "disabled" : ""}>−</button>
          <span>${it.quantity}</span>
          <button data-act="inc" ${it.quantity >= p.stock ? "disabled" : ""}>+</button>
        </div>
      </div>
      <div class="line-right">
        <div class="line-total">${money(it.line_total)}</div>
        <button class="remove" data-act="remove">Remove</button>
      </div>
    </div>`;
}

function render(cart) {
  if (cart.items.length === 0) {
    $("cart").innerHTML = `
      <h1>Your cart</h1>
      <div class="empty" style="grid-column:1/-1">
        Your cart is empty. <a href="/" style="color:var(--brand)">Continue shopping</a>
      </div>`;
    return;
  }

  $("cart").innerHTML = `
    <h1>Your cart (${cart.count} item${cart.count === 1 ? "" : "s"})</h1>
    <div class="lines">${cart.items.map(lineHTML).join("")}</div>
    <aside class="summary">
      <h2>Order summary</h2>
      <div class="sum-row"><span>Subtotal</span><span>${money(cart.total)}</span></div>
      <div class="sum-row"><span>Shipping</span><span>Calculated at checkout</span></div>
      <div class="sum-row total"><span>Total</span><span>${money(cart.total)}</span></div>
      <button class="btn-primary" id="checkout">Proceed to checkout</button>
      <button class="link-btn" id="clear">Clear cart</button>
    </aside>`;

   $("checkout").onclick = () => { location.href = "/checkout/"; };
  $("clear").onclick = clearCart;
  $("cancel-clear").onclick = () => $("clear-confirm").close();
  $("confirm-clear").onclick = () => {
    $("clear-confirm").close();
    call("/cart/", { method: "DELETE" });
  };

  // one listener for all the buttons inside the lines
  document.querySelector(".lines").onclick = (e) => {
    const btn = e.target.closest("button[data-act]");
    if (!btn) return;
    const row = btn.closest(".line");
    const id = row.dataset.id;
    const item = cart.items.find((i) => String(i.id) === id);
    const act = btn.dataset.act;
    if (act === "inc") changeQty(id, item.quantity + 1);
    if (act === "dec") changeQty(id, item.quantity - 1);
    if (act === "remove") removeItem(id);
  };
}

async function call(path, options) {
  try {
    render(await api(path, options));
  } catch (err) {
    if (err.status === 401) {
      tokens.clear();
      location.href = "/login/?next=/cart/";
      return;
    }
    const d = err.data || {};
    toast((d.quantity || [d.detail])[0] || "Something went wrong.", true);
  }
}

const changeQty = (id, quantity) => call(`/cart/items/${id}/`, { method: "PATCH", body: { quantity } });
const removeItem = (id) => call(`/cart/items/${id}/`, { method: "DELETE" });

function clearCart() {
  $("clear-confirm").showModal();
}

async function load() {
  if (!tokens.access) { location.href = "/login/?next=/cart/"; return; }
  await call("/cart/");
}

load();