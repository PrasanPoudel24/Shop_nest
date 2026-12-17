const $ = (id) => document.getElementById(id);

function esc(text) {
  const d = document.createElement("div");
  d.textContent = text ?? "";
  return d.innerHTML;
}

function money(value) {
  return "Rs. " + Number(value).toLocaleString("en-IN", { minimumFractionDigits: 0 });
}

// the slug is the last piece of /product/<slug>/
const slug = location.pathname.split("/").filter(Boolean).pop();

let toastTimer;
function toast(html, bad = false) {
  const t = $("toast");
  t.innerHTML = html;
  t.classList.toggle("bad", bad);
  t.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove("show"), 3500);
}

// header: Cart (with count), My account, Log out
function renderNav(count = 0) {
  if (!tokens.access) {
    $("nav").innerHTML = '<a href="/login/">Log in</a>';
    return;
  }
  $("nav").innerHTML = `
    <a href="/cart/">Cart${count ? `<span class="cart-count">${count}</span>` : ""}</a>
    <a href="/account/">My account</a>`;
}

async function loadCartCount() {
  if (!tokens.access) return renderNav();
  try {
    const cart = await api("/cart/");
    renderNav(cart.count);
  } catch {
    renderNav();
  }
}

function render(p) {
  document.title = `${p.name} · ShopNest`;
  $("crumbs").innerHTML =
    `<a href="/">Shop</a> / ${esc(p.category.name)} / ${esc(p.name)}`;

  const images = p.images || [];
  const first = p.primary_image || (images[0] && images[0].image);
  const inStock = p.stock > 0;

  $("content").innerHTML = `
    <div class="gallery">
      <div class="main" id="main">
        ${first ? `<img src="${esc(first)}" alt="${esc(p.name)}">` : "No image"}
      </div>
      <div class="thumbs" id="thumbs">
        ${images.length > 1 ? images.map((im) => `<img src="${esc(im.image)}" alt="">`).join("") : ""}
      </div>
    </div>

    <div class="pinfo">
      <div class="cat">${esc(p.category.name)}</div>
      <h1>${esc(p.name)}</h1>
      <div class="price">${money(p.price)}</div>
      <div class="stock ${inStock ? "in" : "out"}">
        ${inStock ? (p.stock <= 5 ? `Only ${p.stock} left` : "In stock") : "Sold out"}
      </div>
      <p class="desc">${esc(p.description)}</p>

      <div class="buy">
        <input type="number" id="qty" value="1" min="1" max="${p.stock}" ${inStock ? "" : "disabled"}>
        <button class="btn-primary" id="add" ${inStock ? "" : "disabled"}>Add to cart</button>
      </div>
    </div>`;

  // clicking a thumbnail swaps the main image
  $("thumbs").querySelectorAll("img").forEach((t) => {
    t.onclick = () => {
      $("main").innerHTML = `<img src="${t.src}" alt="">`;
      $("thumbs").querySelectorAll("img").forEach((x) => x.classList.remove("active"));
      t.classList.add("active");
    };
  });

  const add = $("add");
  if (add) add.onclick = () => addToCart(p);
}

async function addToCart(p) {
  // guests must log in first; come back to this page afterward
  if (!tokens.access) {
    location.href = "/login/?next=" + encodeURIComponent(location.pathname);
    return;
  }

  const qty = parseInt($("qty").value, 10);
  if (!qty || qty < 1) return toast("Enter a quantity of at least 1.", true);

  const btn = $("add");
  btn.disabled = true;
  try {
    const cart = await api("/cart/items/", {
      method: "POST",
      body: { product_id: p.id, quantity: qty },
    });
    renderNav(cart.count);
    toast(`Added to cart <a href="/cart/">View cart</a>`);
  } catch (err) {
    if (err.status === 401) {          // refresh token also expired
      tokens.clear();
      location.href = "/login/?next=" + encodeURIComponent(location.pathname);
      return;
    }
    const d = err.data || {};
    const msg = (d.quantity || d.product_id || [d.detail])[0] || "Could not add to cart.";
    toast(esc(msg), true);
  }
  btn.disabled = false;
}

async function load() {
  try {
    render(await api(`/products/${encodeURIComponent(slug)}/`, { auth: false }));
  } catch (err) {
    $("content").innerHTML = err.status === 404
      ? '<div class="empty" style="grid-column:1/-1">Product not found. <a href="/" style="color:var(--brand)">Back to shop</a></div>'
      : '<div class="empty" style="grid-column:1/-1">Could not load this product.</div>';
  }
}

renderNav();
loadCartCount();
load();