const PAGE_SIZE = 12;   // must match PAGE_SIZE in settings.py

const state = {
  search: "", category: "", min_price: "", max_price: "",
  in_stock: false, ordering: "-created_at", page: 1,
};

const $ = (id) => document.getElementById(id);

// Escape text before putting it in HTML, so product names can't inject code
function esc(text) {
  const d = document.createElement("div");
  d.textContent = text ?? "";
  return d.innerHTML;
}

function money(value) {
  return "Rs. " + Number(value).toLocaleString("en-IN", { minimumFractionDigits: 0 });
}

function cardHTML(p) {
  const soldOut = p.stock === 0;
  const img = p.primary_image
    ? `<img src="${esc(p.primary_image)}" alt="${esc(p.name)}" loading="lazy">`
    : "No image";
  return `
    <a class="card" href="/product/${esc(p.slug)}/">
      <div class="thumb">
        ${img}
        ${soldOut ? '<span class="badge">Sold out</span>' : ""}
      </div>
      <div class="info">
        <div class="cat">${esc(p.category.name)}</div>
        <div class="name">${esc(p.name)}</div>
        <div class="price">${money(p.price)}</div>
      </div>
    </a>`;
}

function buildQuery() {
  const q = new URLSearchParams();
  if (state.search) q.set("search", state.search);
  if (state.category) q.set("category", state.category);
  if (state.min_price) q.set("min_price", state.min_price);
  if (state.max_price) q.set("max_price", state.max_price);
  if (state.in_stock) q.set("in_stock", "true");
  q.set("ordering", state.ordering);
  q.set("page", state.page);
  return q.toString();
}

async function loadProducts() {
  $("meta").textContent = "Loading...";
  try {
    const data = await api(`/products/?${buildQuery()}`, { auth: false });
    const grid = $("grid");

    if (data.results.length === 0) {
      grid.innerHTML = "";
      $("meta").textContent = "";
      $("pager").innerHTML = "";
      grid.innerHTML = '<div class="empty" style="grid-column:1/-1">No products match your filters.</div>';
      return;
    }

    grid.innerHTML = data.results.map(cardHTML).join("");
    $("meta").textContent = `${data.count} product${data.count === 1 ? "" : "s"}`;
    renderPager(data);
  } catch (err) {
    // a 404 on a page that no longer exists (e.g. after filtering): go back to page 1
    if (err.status === 404 && state.page > 1) { state.page = 1; return loadProducts(); }
    $("meta").textContent = "Could not load products.";
  }
}

function renderPager(data) {
  const pages = Math.ceil(data.count / PAGE_SIZE);
  const pager = $("pager");
  if (pages <= 1) { pager.innerHTML = ""; return; }
  pager.innerHTML = `
    <button id="prev" ${data.previous ? "" : "disabled"}>Previous</button>
    <span>Page ${state.page} of ${pages}</span>
    <button id="next" ${data.next ? "" : "disabled"}>Next</button>`;
  $("prev").onclick = () => { state.page--; loadProducts(); window.scrollTo(0, 0); };
  $("next").onclick = () => { state.page++; loadProducts(); window.scrollTo(0, 0); };
}

async function loadCategories() {
  try {
    const cats = await api("/categories/", { auth: false });
    $("category").innerHTML =
      '<option value="">All categories</option>' +
      cats.map((c) => `<option value="${esc(c.slug)}">${esc(c.name)}</option>`).join("");
    $("category").value = state.category;   // <- new line
  } catch {}
}
// any filter change goes back to page 1 and reloads
function changed() { state.page = 1; loadProducts(); }

let timer;
$("search").addEventListener("input", (e) => {
  clearTimeout(timer);                       // wait until the user stops typing
  timer = setTimeout(() => { state.search = e.target.value.trim(); changed(); }, 300);
});
$("category").onchange = (e) => { state.category = e.target.value; changed(); };
$("ordering").onchange = (e) => { state.ordering = e.target.value; changed(); };
$("in_stock").onchange = (e) => { state.in_stock = e.target.checked; changed(); };
["min_price", "max_price"].forEach((id) => {
  $(id).addEventListener("change", (e) => { state[id] = e.target.value; changed(); });
});

$("clear").onclick = () => {
  Object.assign(state, { search: "", category: "", min_price: "", max_price: "",
                         in_stock: false, ordering: "-created_at", page: 1 });
  $("search").value = ""; $("category").value = ""; $("min_price").value = "";
  $("max_price").value = ""; $("ordering").value = "-created_at"; $("in_stock").checked = false;
  loadProducts();
};
// header: Log in, or Cart (with count) + My account
async function renderNav() {
  if (!tokens.access) {
    $("nav").innerHTML = '<a href="/login/">Log in</a>';
    return;
  }
  // show the links immediately, then add the count once the cart loads
  $("nav").innerHTML = '<a href="/cart/">Cart</a><a href="/account/">My account</a>';
  try {
    const cart = await api("/cart/");
    if (cart.count) {
      $("nav").innerHTML =
        `<a href="/cart/">Cart<span class="cart-count">${cart.count}</span></a>` +
        '<a href="/account/">My account</a>';
    }
  } catch {}
}
const params = new URLSearchParams(location.search);
if (params.get("category")) state.category = params.get("category");
renderNav();
loadCategories();
loadProducts();