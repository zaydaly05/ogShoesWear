(function () {
  "use strict";

  const CFG = window.OG_CONFIG;
  const PRODUCTS = window.OG_PRODUCTS;
  const CATS = window.OG_CATEGORIES;
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

  const money = new Intl.NumberFormat(CFG.locale, { style: "currency", currency: CFG.currency, maximumFractionDigits: 0 });
  const fmt = n => money.format(n);
  const byId = id => PRODUCTS.find(p => p.id === id);
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const catLabel = id => (CATS.find(c => c.id === id) || {}).label || id;
  const sizesFor = p => p.sizes || CFG.sizes;

  /* Light tint of a hex colour, used behind each shoe */
  function tint(hex, amount = 0.78) {
    const n = parseInt(hex.slice(1), 16);
    const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
    const mix = c => Math.round(c + (255 - c) * amount);
    return `rgb(${mix(r)}, ${mix(g)}, ${mix(b)})`;
  }

  function shoeArt(p, ci = 0, opts = {}) {
    const cw = p.colorways[ci];
    if (cw.image) return `<img src="${esc(cw.image)}" alt="${opts.label ? esc(opts.label) : ""}" loading="lazy">`;
    return drawSneaker(cw.colors, p.silhouette, opts);
  }

  /* ---------- Persistent state ---------- */
  const store = {
    get(key, fallback) {
      try { return JSON.parse(localStorage.getItem("og:" + key)) ?? fallback; } catch { return fallback; }
    },
    set(key, val) {
      try { localStorage.setItem("og:" + key, JSON.stringify(val)); } catch { /* storage full or blocked */ }
    }
  };

  const state = {
    category: "all",
    gender: "all",
    sort: "featured",
    cart: store.get("cart", []).filter(l => byId(l.id)),
    wish: store.get("wish", []).filter(id => byId(id)),
    cardColor: {}
  };

  /* ---------- Static bits from config ---------- */
  $$("[data-free-ship]").forEach(el => (el.textContent = fmt(CFG.freeShippingOver)));
  $$("[data-email]").forEach(el => { el.href = "mailto:" + CFG.email; if (!el.textContent) el.textContent = CFG.email; });
  $$("[data-instagram]").forEach(el => (el.href = CFG.instagram));
  $$("[data-tiktok]").forEach(el => (el.href = CFG.tiktok));
  $("[data-year]").textContent = new Date().getFullYear();

  /* ---------- Toast ---------- */
  let toastTimer;
  function toast(msg) {
    const t = $("[data-toast]");
    t.textContent = msg;
    t.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove("show"), 2600);
  }

  /* ---------- Swatch markup ---------- */
  function swatchBtn(cw, i, selected, extra = "") {
    const [a, b] = [cw.colors[0], cw.colors[2] === cw.colors[0] ? cw.colors[3] : cw.colors[2]];
    return `<button type="button" class="swatch ${extra}" style="--a:${a};--b:${b}" data-ci="${i}"
      aria-label="${esc(cw.name)}" title="${esc(cw.name)}" ${extra.includes("swatch-sm") ? `aria-pressed="${selected}"` : `role="radio" aria-checked="${selected}"`}></button>`;
  }

  /* ---------- Hero colorway picker ---------- */
  const heroProduct = PRODUCTS[0];
  let heroCi = 0;
  function renderHero(animate) {
    const cw = heroProduct.colorways[heroCi];
    const stage = $("[data-hero-shoe]");
    stage.innerHTML = shoeArt(heroProduct, heroCi);
    if (animate) { stage.classList.remove("swap"); void stage.offsetWidth; stage.classList.add("swap"); }
    $("[data-hero-colorname]").textContent = cw.name;
    $("[data-hero-price]").textContent = fmt(heroProduct.price);
    $(".stage-ring").style.background = tint(cw.colors[0], 0.82);
    $("[data-hero-swatches]").innerHTML = heroProduct.colorways.map((c, i) => swatchBtn(c, i, i === heroCi)).join("");
  }
  $("[data-hero-swatches]").addEventListener("click", e => {
    const b = e.target.closest(".swatch");
    if (!b) return;
    heroCi = +b.dataset.ci;
    renderHero(true);
    $(`[data-hero-swatches] [data-ci="${heroCi}"]`).focus();
  });
  $("[data-hero-swatches]").addEventListener("keydown", e => {
    if (!["ArrowRight", "ArrowLeft", "ArrowUp", "ArrowDown"].includes(e.key)) return;
    e.preventDefault();
    const n = heroProduct.colorways.length;
    heroCi = (heroCi + (e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : -1) + n) % n;
    renderHero(true);
    $(`[data-hero-swatches] [data-ci="${heroCi}"]`).focus();
  });

  /* ---------- Category tiles ---------- */
  const tileArt = { lifestyle: ["og-street-low", "#FFF6E0"], running: ["og-runner-x", "#CFF0FA"], basketball: ["og-court-pro", "#FFF200"], kids: ["og-mini-high", "#FFD6DC"] };
  $("[data-cat-grid]").innerHTML = Object.entries(tileArt).map(([cat, [pid, bg]]) => {
    const p = byId(pid);
    const count = PRODUCTS.filter(x => x.category === cat).length;
    return `<a class="cat-tile" href="#shop" data-filter="${cat}" style="--tile:${bg}">
      <div><h3>${esc(catLabel(cat))}</h3><p>${count} styles</p></div>
      ${shoeArt(p, 0, { sticker: false })}
    </a>`;
  }).join("");

  /* ---------- Filters ---------- */
  const chipDefs = [...CATS, { id: "sale", label: "Sale" }];
  function renderChips() {
    $("[data-chips]").innerHTML = chipDefs.map(c =>
      `<button type="button" class="chip" role="tab" data-chip="${c.id}" aria-selected="${state.category === c.id}">${esc(c.label)}</button>`
    ).join("");
  }
  $("[data-chips]").addEventListener("click", e => {
    const b = e.target.closest("[data-chip]");
    if (b) setCategory(b.dataset.chip);
  });
  $("[data-gender]").addEventListener("change", e => { state.gender = e.target.value; renderGrid(); });
  $("[data-sort]").addEventListener("change", e => { state.sort = e.target.value; renderGrid(); });

  function setCategory(cat) {
    state.category = cat;
    renderChips();
    renderGrid();
    $$(".main-nav a[data-filter]").forEach(a => a.setAttribute("aria-current", String(a.dataset.filter === cat && cat !== "all")));
  }

  function filtered() {
    let list = PRODUCTS.filter(p => {
      if (state.category === "sale" && !p.compareAt) return false;
      if (!["all", "sale"].includes(state.category) && p.category !== state.category) return false;
      if (state.gender !== "all" && p.gender !== state.gender) return false;
      return true;
    });
    const sorters = {
      "price-asc": (a, b) => a.price - b.price,
      "price-desc": (a, b) => b.price - a.price,
      rating: (a, b) => b.rating - a.rating,
      name: (a, b) => a.name.localeCompare(b.name)
    };
    if (sorters[state.sort]) list = [...list].sort(sorters[state.sort]);
    return list;
  }

  /* ---------- Product grid ---------- */
  const heart = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20s-7.5-4.6-7.5-10A4.3 4.3 0 0 1 12 7.4 4.3 4.3 0 0 1 19.5 10c0 5.4-7.5 10-7.5 10Z"/></svg>`;

  function priceHtml(p, cls) {
    return p.compareAt
      ? `<p class="${cls} on-sale"><s>${fmt(p.compareAt)}</s>${fmt(p.price)}</p>`
      : `<p class="${cls}">${fmt(p.price)}</p>`;
  }

  function cardHtml(p) {
    const ci = state.cardColor[p.id] || 0;
    const wished = state.wish.includes(p.id);
    const cw = p.colorways[ci];
    return `<li class="product-card" data-pid="${p.id}">
      <button type="button" class="card-visual" data-open="${p.id}" style="--tint:${tint(cw.colors[0])}" aria-label="View ${esc(p.name)}, ${esc(cw.name)}">
        ${shoeArt(p, ci, { sticker: false })}
        ${p.badge ? `<span class="card-badge" data-kind="${esc(p.badge)}">${esc(p.badge)}</span>` : ""}
      </button>
      <button type="button" class="icon-btn card-wish" data-wish="${p.id}" aria-pressed="${wished}" aria-label="${wished ? "Remove" : "Save"} ${esc(p.name)} ${wished ? "from" : "to"} saved shoes">${heart}</button>
      <div class="card-body">
        <div class="card-title-row">
          <h3 class="card-title"><button type="button" data-open="${p.id}">${esc(p.name)}</button></h3>
          ${priceHtml(p, "card-price")}
        </div>
        <div class="card-meta">
          <span>${esc(catLabel(p.category))}<span class="rating">, rated ${p.rating}</span></span>
          <div class="swatches" aria-label="Colours">${p.colorways.map((c, i) => swatchBtn(c, i, i === ci, "swatch-sm")).join("")}</div>
        </div>
      </div>
    </li>`;
  }

  function renderGrid() {
    const list = filtered();
    $("[data-grid]").innerHTML = list.map(cardHtml).join("");
    $("[data-empty]").hidden = list.length > 0;
    $("[data-result-count]").textContent = `${list.length} ${list.length === 1 ? "style" : "styles"}`;
  }

  $("[data-grid]").addEventListener("click", e => {
    const card = e.target.closest(".product-card");
    if (!card) return;
    const pid = card.dataset.pid;
    const sw = e.target.closest(".swatch");
    if (sw) {
      state.cardColor[pid] = +sw.dataset.ci;
      card.outerHTML = cardHtml(byId(pid));
      $(`.product-card[data-pid="${pid}"] .swatch[data-ci="${sw.dataset.ci}"]`).focus();
      return;
    }
    const wb = e.target.closest("[data-wish]");
    if (wb) { toggleWish(pid, wb); return; }
    if (e.target.closest("[data-open]")) openProduct(pid, state.cardColor[pid] || 0);
  });

  $("[data-action='reset-filters']").addEventListener("click", () => {
    state.gender = "all"; $("[data-gender]").value = "all";
    setCategory("all");
  });

  /* ---------- Wishlist ---------- */
  function toggleWish(pid, btn) {
    const i = state.wish.indexOf(pid);
    if (i >= 0) state.wish.splice(i, 1); else state.wish.push(pid);
    store.set("wish", state.wish);
    const on = state.wish.includes(pid);
    $$(`[data-wish="${pid}"]`).forEach(b => {
      b.setAttribute("aria-pressed", on);
      b.setAttribute("aria-label", `${on ? "Remove" : "Save"} ${byId(pid).name} ${on ? "from" : "to"} saved shoes`);
    });
    if (btn) { btn.classList.remove("pop"); void btn.offsetWidth; btn.classList.add("pop"); }
    updateCounts();
    renderWish();
    toast(on ? `Saved ${byId(pid).name}` : `Removed ${byId(pid).name} from saved shoes`);
  }

  function renderWish() {
    const lines = $("[data-wish-lines]");
    lines.innerHTML = state.wish.map(id => {
      const p = byId(id);
      return `<li class="cart-line">
        <button type="button" class="line-visual" data-open="${p.id}" style="--tint:${tint(p.colorways[0].colors[0])}" aria-label="View ${esc(p.name)}">${shoeArt(p, 0, { sticker: false })}</button>
        <div class="line-info"><strong>${esc(p.name)}</strong><span>${esc(catLabel(p.category))}</span></div>
        <div class="line-side"><span class="line-price">${fmt(p.price)}</span><button type="button" class="line-remove" data-unwish="${p.id}">Remove</button></div>
      </li>`;
    }).join("");
    $("[data-wish-empty]").hidden = state.wish.length > 0;
  }
  $("[data-wish-lines]").addEventListener("click", e => {
    const o = e.target.closest("[data-open]");
    if (o) { closeDrawer(); openProduct(o.dataset.open, 0); return; }
    const r = e.target.closest("[data-unwish]");
    if (r) toggleWish(r.dataset.unwish);
  });

  /* ---------- Product dialog ---------- */
  const pd = { el: $("[data-product-dialog]"), pid: null, ci: 0, size: null, qty: 1 };

  function openProduct(pid, ci = 0) {
    Object.assign(pd, { pid, ci, size: null, qty: 1 });
    renderProduct(false);
    $("[data-pd-error]").textContent = "";
    openDialog(pd.el);
  }

  function renderProduct(animate) {
    const p = byId(pd.pid);
    const cw = p.colorways[pd.ci];
    const vis = $("[data-pd-visual]");
    vis.style.setProperty("--tint", tint(cw.colors[0]));
    vis.innerHTML = shoeArt(p, pd.ci, { label: `${p.name} in ${cw.name}` });
    if (animate) { vis.classList.remove("swap"); void vis.offsetWidth; vis.classList.add("swap"); }
    $("[data-pd-cat]").textContent = `${catLabel(p.category)}, ${p.gender === "kids" ? "kids" : p.gender}`;
    $("[data-pd-title]").textContent = p.name;
    $("[data-pd-rating]").textContent = `Rated ${p.rating} out of 5 by customers`;
    $("[data-pd-price]").outerHTML = priceHtml(p, "pd-price").replace("<p ", "<p data-pd-price ");
    $("[data-pd-colorname]").textContent = cw.name;
    $("[data-pd-swatches]").innerHTML = p.colorways.map((c, i) => swatchBtn(c, i, i === pd.ci, "swatch-pd")).join("");
    $$("[data-pd-swatches] .swatch").forEach(b => { b.removeAttribute("role"); b.setAttribute("aria-pressed", b.getAttribute("aria-checked")); b.removeAttribute("aria-checked"); });
    $("[data-pd-sizes]").innerHTML = sizesFor(p).map(s =>
      `<button type="button" class="size-btn" data-size="${s}" aria-pressed="${pd.size === s}">${s}</button>`).join("");
    $("[data-pd-qty] output").textContent = pd.qty;
    $("[data-pd-desc]").textContent = p.description;
    $("[data-pd-features]").innerHTML = p.features.map(f => `<li>${esc(f)}</li>`).join("");
    const w = $(".pd-wish");
    w.dataset.wish = p.id;
    const on = state.wish.includes(p.id);
    w.setAttribute("aria-pressed", on);
    w.setAttribute("aria-label", `${on ? "Remove" : "Save"} ${p.name} ${on ? "from" : "to"} saved shoes`);
  }

  $("[data-pd-swatches]").addEventListener("click", e => {
    const b = e.target.closest(".swatch");
    if (!b) return;
    pd.ci = +b.dataset.ci;
    renderProduct(true);
    $(`[data-pd-swatches] [data-ci="${pd.ci}"]`).focus();
  });
  $("[data-pd-sizes]").addEventListener("click", e => {
    const b = e.target.closest("[data-size]");
    if (!b) return;
    pd.size = +b.dataset.size;
    $$("[data-pd-sizes] .size-btn").forEach(x => x.setAttribute("aria-pressed", String(x === b)));
    $("[data-pd-error]").textContent = "";
  });
  $("[data-pd-qty]").addEventListener("click", e => {
    const b = e.target.closest("[data-step]");
    if (!b) return;
    pd.qty = Math.min(10, Math.max(1, pd.qty + +b.dataset.step));
    $("[data-pd-qty] output").textContent = pd.qty;
  });
  $(".pd-wish").addEventListener("click", e => toggleWish(pd.pid, e.currentTarget));
  $("[data-action='add-to-bag']").addEventListener("click", () => {
    if (!pd.size) {
      $("[data-pd-error]").textContent = "Choose a size to add this pair to your bag.";
      const g = $("[data-pd-sizes]");
      g.classList.remove("shake"); void g.offsetWidth; g.classList.add("shake");
      g.querySelector(".size-btn").focus();
      return;
    }
    addToCart(pd.pid, pd.ci, pd.size, pd.qty);
    closeDialog(pd.el);
    openCart();
  });
  $("[data-action='goto-sizes']").addEventListener("click", () => closeDialog(pd.el));
  $("[data-action='hero-open']").addEventListener("click", () => openProduct(heroProduct.id, heroCi));

  /* ---------- Cart ---------- */
  const lineKey = (id, ci, size) => `${id}|${ci}|${size}`;

  function addToCart(id, ci, size, qty) {
    const key = lineKey(id, ci, size);
    const line = state.cart.find(l => l.key === key);
    if (line) line.qty = Math.min(10, line.qty + qty);
    else state.cart.push({ key, id, ci, size, qty });
    saveCart();
    toast(`Added ${byId(id).name} to your bag`);
  }

  function saveCart() {
    store.set("cart", state.cart);
    renderCart();
    updateCounts(true);
  }

  function totals() {
    const subtotal = state.cart.reduce((s, l) => s + byId(l.id).price * l.qty, 0);
    const shipping = subtotal === 0 || subtotal >= CFG.freeShippingOver ? 0 : CFG.shippingFee;
    return { subtotal, shipping, total: subtotal + shipping };
  }

  function renderCart() {
    const { subtotal, shipping, total } = totals();
    $("[data-cart-lines]").innerHTML = state.cart.map(l => {
      const p = byId(l.id), cw = p.colorways[l.ci];
      return `<li class="cart-line" data-key="${l.key}">
        <div class="line-visual" style="--tint:${tint(cw.colors[0])}">${shoeArt(p, l.ci, { sticker: false })}</div>
        <div class="line-info">
          <strong>${esc(p.name)}</strong>
          <span>${esc(cw.name)}, EU ${l.size}</span>
          <div class="qty qty-sm" style="margin-top:.4rem;width:max-content">
            <button type="button" data-line-step="-1" aria-label="Decrease quantity of ${esc(p.name)}">&minus;</button>
            <output>${l.qty}</output>
            <button type="button" data-line-step="1" aria-label="Increase quantity of ${esc(p.name)}">+</button>
          </div>
        </div>
        <div class="line-side">
          <span class="line-price">${fmt(p.price * l.qty)}</span>
          <button type="button" class="line-remove" data-line-remove>Remove</button>
        </div>
      </li>`;
    }).join("");
    const empty = state.cart.length === 0;
    $("[data-cart-empty]").hidden = !empty;
    $("[data-cart-foot]").hidden = empty;
    $("[data-ship-meter]").hidden = empty;
    $$("[data-subtotal]").forEach(el => (el.textContent = fmt(subtotal)));
    $$("[data-shipping]").forEach(el => (el.textContent = shipping ? fmt(shipping) : "Free"));
    $$("[data-total]").forEach(el => (el.textContent = fmt(total)));

    const left = CFG.freeShippingOver - subtotal;
    $("[data-ship-text]").textContent = left > 0
      ? `Add ${fmt(left)} more for free delivery.`
      : "Your order ships free.";
    $("[data-ship-bar]").style.width = Math.min(100, (subtotal / CFG.freeShippingOver) * 100) + "%";
    $("[data-ship-meter]").classList.toggle("done", left <= 0);
  }

  $("[data-cart-lines]").addEventListener("click", e => {
    const li = e.target.closest("[data-key]");
    if (!li) return;
    const line = state.cart.find(l => l.key === li.dataset.key);
    const step = e.target.closest("[data-line-step]");
    if (step) {
      line.qty += +step.dataset.lineStep;
      if (line.qty < 1) state.cart = state.cart.filter(l => l !== line);
      line.qty = Math.min(10, line.qty);
      saveCart();
      const again = $(`[data-key="${CSS.escape(li.dataset.key)}"] [data-line-step="${step.dataset.lineStep}"]`);
      if (again) again.focus();
      return;
    }
    if (e.target.closest("[data-line-remove]")) {
      state.cart = state.cart.filter(l => l !== line);
      saveCart();
      toast(`Removed ${byId(line.id).name} from your bag`);
    }
  });

  function updateCounts(bump) {
    const n = state.cart.reduce((s, l) => s + l.qty, 0);
    const c = $("[data-cart-count]");
    c.textContent = n; c.hidden = n === 0;
    if (bump && n) { c.classList.remove("bump"); void c.offsetWidth; c.classList.add("bump"); }
    $(".bag-btn").setAttribute("aria-label", `Open bag, ${n} ${n === 1 ? "item" : "items"}`);
    const w = $("[data-wish-count]");
    w.textContent = state.wish.length; w.hidden = state.wish.length === 0;
  }

  /* ---------- Drawers ---------- */
  let activeDrawer = null, drawerReturn = null;
  const backdrop = $("[data-backdrop]");
  function openDrawer(el) {
    if (activeDrawer) closeDrawer(true);
    drawerReturn = document.activeElement;
    activeDrawer = el;
    backdrop.hidden = false;
    requestAnimationFrame(() => backdrop.classList.add("show"));
    el.classList.add("open");
    el.setAttribute("aria-hidden", "false");
    el.setAttribute("role", "dialog");
    el.setAttribute("aria-modal", "true");
    document.body.style.overflow = "hidden";
    setTimeout(() => (el.querySelector(".drawer-head .icon-btn") || el).focus(), 50);
  }
  function closeDrawer(silent) {
    if (!activeDrawer) return;
    activeDrawer.classList.remove("open");
    activeDrawer.setAttribute("aria-hidden", "true");
    activeDrawer = null;
    backdrop.classList.remove("show");
    setTimeout(() => { if (!activeDrawer) backdrop.hidden = true; }, 300);
    document.body.style.overflow = "";
    if (!silent && drawerReturn && document.contains(drawerReturn)) drawerReturn.focus();
  }
  const openCart = () => openDrawer($("[data-cart-drawer]"));
  backdrop.addEventListener("click", () => closeDrawer());
  document.addEventListener("keydown", e => {
    if (e.key === "Escape" && activeDrawer) closeDrawer();
    if (e.key === "Tab" && activeDrawer) {
      const f = $$("a[href], button:not([disabled]), input, select, [tabindex]:not([tabindex='-1'])", activeDrawer).filter(x => x.offsetParent);
      if (!f.length) return;
      const first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  });

  /* ---------- Dialogs ---------- */
  function openDialog(d) {
    if (!d.open) d.showModal();
    document.body.style.overflow = "hidden";
  }
  function closeDialog(d) {
    if (d.open) d.close();
  }
  $$("dialog").forEach(d => {
    d.addEventListener("close", () => { if (!activeDrawer) document.body.style.overflow = ""; });
    d.addEventListener("click", e => { if (e.target === d) d.close(); }); // click on backdrop
  });

  /* ---------- Search ---------- */
  const searchDlg = $("[data-search-dialog]");
  const searchInput = $("[data-search-input]");
  function renderSearch() {
    const q = searchInput.value.trim().toLowerCase();
    const out = $("[data-search-results]");
    if (!q) { out.innerHTML = `<li class="search-hint">Try "running", "high", "kids" or "volt".</li>`; return; }
    const hits = PRODUCTS.filter(p =>
      [p.name, p.category, p.gender, p.silhouette, p.description, ...p.colorways.map(c => c.name)].join(" ").toLowerCase().includes(q));
    out.innerHTML = hits.length
      ? hits.map(p => `<li><button type="button" data-open="${p.id}">
          <span class="line-visual" style="--tint:${tint(p.colorways[0].colors[0])}">${shoeArt(p, 0, { sticker: false })}</span>
          <span><span class="s-name">${esc(p.name)}</span><br><span class="s-cat">${esc(catLabel(p.category))}</span></span>
          <span class="s-price">${fmt(p.price)}</span></button></li>`).join("")
      : `<li class="search-hint">No shoes match "${esc(searchInput.value)}". Try a style like running or lifestyle.</li>`;
  }
  searchInput.addEventListener("input", renderSearch);
  $("[data-search-results]").addEventListener("click", e => {
    const b = e.target.closest("[data-open]");
    if (!b) return;
    closeDialog(searchDlg);
    openProduct(b.dataset.open, 0);
  });

  /* ---------- Checkout ---------- */
  const coDlg = $("[data-checkout-dialog]");
  const coForm = $("[data-checkout-form]");

  function openCheckout() {
    if (!state.cart.length) return;
    closeDrawer(true);
    $("[data-checkout-form-view]").hidden = false;
    $("[data-confirm-view]").hidden = true;
    $("[data-co-lines]").innerHTML = state.cart.map(l => {
      const p = byId(l.id), cw = p.colorways[l.ci];
      return `<li><div class="line-visual">${shoeArt(p, l.ci, { sticker: false })}</div>
        <div><strong>${esc(p.name)}</strong>${esc(cw.name)}, EU ${l.size}, qty ${l.qty}</div>
        <span>${fmt(p.price * l.qty)}</span></li>`;
    }).join("");
    const saved = store.get("customer", null);
    if (saved) Object.entries(saved).forEach(([k, v]) => { const f = coForm.elements[k]; if (f && f.type !== "radio" && !f.value) f.value = v; });
    openDialog(coDlg);
  }

  const messages = {
    name: "Enter your full name.",
    phone: "Enter a phone number so the courier can reach you.",
    email: "Enter a valid email, or leave it empty.",
    city: "Enter your city.",
    address: "Enter your street, building and floor."
  };

  function validateField(input) {
    const field = input.closest(".field");
    if (!field) return true;
    const ok = input.checkValidity() && (!input.required || input.value.trim() !== "");
    field.classList.toggle("invalid", !ok);
    input.setAttribute("aria-invalid", String(!ok));
    const err = field.querySelector(".field-error");
    if (err) {
      err.textContent = ok ? "" : messages[input.name] || "Check this field.";
      err.id = err.id || "err-" + input.name;
      input.setAttribute("aria-describedby", err.id);
    }
    return ok;
  }
  coForm.addEventListener("blur", e => { if (e.target.matches("input")) validateField(e.target); }, true);
  coForm.addEventListener("input", e => { if (e.target.closest(".invalid")) validateField(e.target); });

  coForm.addEventListener("submit", e => {
    e.preventDefault();
    const inputs = $$("input:not([type=radio]), textarea", coForm);
    const bad = inputs.filter(i => !validateField(i));
    if (bad.length) { bad[0].focus(); return; }

    const data = Object.fromEntries(new FormData(coForm));
    const { subtotal, shipping, total } = totals();
    const order = {
      id: "OG-" + Date.now().toString(36).toUpperCase().slice(-6),
      date: new Date().toISOString(),
      customer: data,
      items: state.cart.map(l => {
        const p = byId(l.id);
        return { name: p.name, colorway: p.colorways[l.ci].name, size: l.size, qty: l.qty, price: p.price };
      }),
      subtotal, shipping, total
    };
    const orders = store.get("orders", []);
    orders.push(order);
    store.set("orders", orders);
    const { notes, ...customer } = data;
    store.set("customer", customer);

    $("[data-confirm-name]").textContent = data.name.split(" ")[0];
    $("[data-confirm-id]").textContent = order.id;
    $("[data-confirm-phone]").textContent = data.phone;
    $("[data-confirm-shoe]").innerHTML = shoeArt(byId(state.cart[0].id), state.cart[0].ci);

    const wa = $("[data-confirm-wa]");
    if (CFG.whatsapp) {
      const text = [
        `New order ${order.id}`,
        ...order.items.map(i => `${i.qty} x ${i.name} (${i.colorway}, EU ${i.size}) ${fmt(i.price * i.qty)}`),
        `Total: ${fmt(total)} (${data.payment})`,
        `${data.name}, ${data.phone}`,
        `${data.address}${data.area ? ", " + data.area : ""}, ${data.city}`,
        data.notes ? `Notes: ${data.notes}` : ""
      ].filter(Boolean).join("\n");
      wa.href = `https://wa.me/${CFG.whatsapp}?text=${encodeURIComponent(text)}`;
      wa.hidden = false;
    } else wa.hidden = true;

    state.cart = [];
    saveCart();
    coForm.reset();
    $("[data-checkout-form-view]").hidden = true;
    $("[data-confirm-view]").hidden = false;
    coDlg.scrollTop = 0;
    $("[data-confirm-view] .btn-primary").focus();
  });

  /* ---------- Size table ---------- */
  const sizeRows = [
    [36, 3.5, 4.5, 5.5, 22.5], [37, 4, 5, 6.5, 23.5], [38, 5, 6, 7, 24], [39, 6, 7, 8, 24.5],
    [40, 6.5, 7.5, 8.5, 25], [41, 7, 8, 9.5, 26], [42, 8, 9, 10, 26.5], [43, 9, 10, 11, 27.5],
    [44, 9.5, 10.5, 11.5, 28], [45, 10.5, 11.5, 12.5, 29], [46, 11, 12, 13, 29.5]
  ];
  $("[data-size-rows]").innerHTML = sizeRows.map(r =>
    `<tr><td>${r[0]}</td><td>${r[1]}</td><td>${r[2]}</td><td>${r[3]}</td><td>${r[4]} cm</td></tr>`).join("");

  /* ---------- Newsletter ---------- */
  $("[data-news-form]").addEventListener("submit", e => {
    e.preventDefault();
    const input = e.target.elements.email;
    const msg = $("[data-news-msg]");
    if (!input.value || !input.checkValidity()) {
      msg.textContent = "Enter a valid email address, like name@example.com.";
      input.focus();
      return;
    }
    const list = store.get("newsletter", []);
    if (!list.includes(input.value)) list.push(input.value);
    store.set("newsletter", list);
    msg.textContent = "You're on the list. We'll email you when new pairs land.";
    input.value = "";
  });

  /* ---------- Global actions ---------- */
  const mobileNav = $("#mobile-nav");
  document.addEventListener("click", e => {
    const filterLink = e.target.closest("[data-filter]");
    if (filterLink) {
      setCategory(filterLink.dataset.filter);
      if (!mobileNav.hidden) toggleMenu(false);
    }
    const a = e.target.closest("[data-action]");
    if (!a) return;
    switch (a.dataset.action) {
      case "cart": openCart(); break;
      case "close-cart": closeDrawer(); break;
      case "wishlist": renderWish(); openDrawer($("[data-wish-drawer]")); break;
      case "close-wish": closeDrawer(); break;
      case "search": searchInput.value = ""; renderSearch(); openDialog(searchDlg); searchInput.focus(); break;
      case "close-dialog": closeDialog(a.closest("dialog")); break;
      case "checkout": openCheckout(); break;
      case "menu": toggleMenu(); break;
    }
  });

  function toggleMenu(force) {
    const open = force ?? mobileNav.hidden;
    mobileNav.hidden = !open;
    $(".menu-btn").setAttribute("aria-expanded", String(open));
    $(".menu-btn").setAttribute("aria-label", open ? "Close menu" : "Open menu");
  }
  $$("#mobile-nav a").forEach(a => a.addEventListener("click", () => toggleMenu(false)));

  /* Header border once scrolled */
  const header = $(".site-header");
  const onScroll = () => header.classList.toggle("scrolled", window.scrollY > 8);
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  /* ---------- Search-engine product data (Google rich results) ---------- */
  const ld = document.createElement("script");
  ld.type = "application/ld+json";
  ld.textContent = JSON.stringify({
    "@context": "https://schema.org",
    "@type": "ItemList",
    itemListElement: PRODUCTS.map((p, i) => ({
      "@type": "ListItem",
      position: i + 1,
      item: {
        "@type": "Product",
        name: p.name,
        description: p.description,
        brand: { "@type": "Brand", name: "OG Shoeswear" },
        color: p.colorways.map(c => c.name).join(", "),
        offers: { "@type": "Offer", price: p.price, priceCurrency: CFG.currency, availability: "https://schema.org/InStock" }
      }
    }))
  });
  document.head.appendChild(ld);

  /* ---------- Offline support + installable app ---------- */
  if ("serviceWorker" in navigator && (location.protocol === "https:" || location.hostname === "localhost")) {
    window.addEventListener("load", () => navigator.serviceWorker.register("/sw.js").catch(() => {}));
  }

  /* ---------- Init ---------- */
  renderHero(false);
  renderChips();
  renderGrid();
  renderCart();
  renderWish();
  updateCounts();
  requestAnimationFrame(() => document.documentElement.classList.add("is-loaded"));
})();
