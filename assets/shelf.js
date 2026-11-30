/* واجهة «رفّ المكتبة» — مكتبة د. حمزة بن فايع الفتحي
   البيانات من books.json كما هي (site.groups + books)، فإضافة كتاب من صفحة الإدارة تظهر هنا تلقائياً. */
(async function () {
  const { loadLibrary, readerUrl, ar, store, en, track, hits, bookPath, plural } = window.Lib;
  const $ = (id) => document.getElementById(id);
  const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
  const svg = (p, sw) => '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="' + (sw || 1.8) + '" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + p + "</svg>";
  const plain = (x) => (x || "").replace(/[ً-ْ]/g, "");
  const norm = (s) => String(s || "").toLowerCase().replace(/[أإآ]/g, "ا").replace(/ة/g, "ه").replace(/ى/g, "ي").replace(/[ً-ْـ]/g, "");
  const RM = matchMedia("(prefers-reduced-motion: reduce)").matches;

  const data = await loadLibrary();
  const site = data.site, books = data.books;
  const NEW_DAYS = +site.newDays || 45, launch = String(site.preparedDate || "").slice(0, 10);
  const isNew = (b) => { const d = String(b.added || "").slice(0, 10); if (!/^\d{4}-\d{2}-\d{2}$/.test(d) || (launch && d <= launch)) return false; return (Date.now() - Date.parse(d)) / 86400000 <= NEW_DAYS; };
  const catsOf = (b) => [b.category, ...(Array.isArray(b.alsoIn) ? b.alsoIn : [])].filter(Boolean);
  const pagesOf = (list) => list.reduce((a, b) => a + (+b.pages || 0), 0);

  // ===== النصوص =====
  if (site.title) { $("title").textContent = site.title; document.title = plain(site.title) + (site.author ? " — " + site.author : ""); }
  $("author").textContent = site.author || ""; $("author").hidden = !site.author;
  if (site.authorArt && site.authorArt.name) { const au = $("author"); au.textContent = ""; au.classList.add("art"); au.setAttribute("aria-label", site.author || plain(site.authorArt.name));
    if (site.authorArt.pre) au.appendChild(el("span", "au-pre", site.authorArt.pre)); au.appendChild(el("span", "au-name", site.authorArt.name)); au.hidden = false; }
  $("subtitle").textContent = site.subtitle || ""; $("subtitle").hidden = !site.subtitle;
  $("bTitle").textContent = $("fTitle").textContent = site.brandTitle || site.title || "المكتبة";
  $("bAuthor").textContent = $("fAuthor").textContent = site.brandSub || site.author || "";
  $("fSub").textContent = site.subtitle || "";

  // تاريخ اليوم
  const fmtH = (d) => new Intl.DateTimeFormat("ar-SA-u-ca-islamic-umalqura-nu-arab", { weekday: "long", day: "numeric", month: "long", year: "numeric" }).format(d);
  const fmtG = (d) => new Intl.DateTimeFormat("ar-SA-u-ca-gregory-nu-arab", { day: "numeric", month: "long", year: "numeric" }).format(d) + " م";
  const fmtH2 = (d) => new Intl.DateTimeFormat("ar-SA-u-ca-islamic-umalqura-nu-arab", { day: "numeric", month: "long", year: "numeric" }).format(d);
  [fmtH(new Date()), fmtG(new Date())].forEach((t, i) => { if (i) $("today").appendChild(el("span", "sep", "•")); $("today").appendChild(el("span", "", t)); });

  // ===== المجموعات (الرفوف) =====
  const GROUPS = [];
  (site.groups || []).forEach((g) => { if (!g || !g.name) return; const flat = []; (g.cats || []).forEach((c) => { if (c && typeof c === "object" && Array.isArray(c.cats)) flat.push(...c.cats); else if (c) flat.push(c); }); GROUPS.push({ name: g.name, desc: g.desc || "", cats: flat }); });
  if (!GROUPS.length) (site.categories || []).forEach((c) => GROUPS.push({ name: c, desc: (site.catDesc && site.catDesc[c]) || "", cats: [c] }));
  const orphan = books.filter((b) => !catsOf(b).some((c) => GROUPS.some((g) => g.cats.includes(c))));
  if (orphan.length) GROUPS.push({ name: "أخرى", desc: "", cats: [...new Set(orphan.map((b) => b.category || "أخرى"))] });
  const inGrp = (g) => books.filter((b) => catsOf(b).some((c) => g.cats.includes(c)));
  const grpOf = (b) => GROUPS.find((g) => catsOf(b).some((c) => g.cats.includes(c)));

  // حقائق سريعة
  const fact = (n, w) => { if (!n) return; const li = el("li"); const b = el("b", "", en(n)); b.dir = "ltr"; li.append(b, el("span", "", plural(n, w))); $("facts").appendChild(li); };
  fact(books.length, "book"); fact(GROUPS.length, "group"); fact(pagesOf(books), "page");

  // واتساب (إن وُجد)
  let waNum = String(site.whatsapp || "").replace(/[^0-9]/g, "");
  if (waNum.startsWith("00")) waNum = waNum.slice(2);
  if (/^05\d{8}$/.test(waNum)) waNum = "966" + waNum.slice(1); else if (/^5\d{8}$/.test(waNum)) waNum = "966" + waNum;
  if (waNum) { const fab = $("waFab"); fab.href = "https://wa.me/" + waNum + "?text=" + encodeURIComponent("السلام عليكم ورحمة الله، تواصلت معكم من موقع " + plain(site.title || "المكتبة")); fab.hidden = false; }

  // ===== لون الكعب: من books.json (spine) وإلا يُستخرج من الغلاف ويُغمَّق ليبقى الخط الذهبي واضحاً =====
  const spineCache = {};
  function spineFromCover(b) {
    if (spineCache[b.id]) return spineCache[b.id];
    return (spineCache[b.id] = new Promise((ok) => {
      if (!b.cover) return ok(null);
      const im = new Image(); im.decoding = "async";
      im.onload = () => { try {
        const c = document.createElement("canvas"); c.width = 40; c.height = 56; const x = c.getContext("2d", { willReadFrequently: true }); x.drawImage(im, 0, 0, 40, 56);
        const d = x.getImageData(0, 0, 40, 56).data; let R = 0, G = 0, B = 0, W = 0;
        for (let i = 0; i < d.length; i += 4) { const r = d[i] / 255, g = d[i + 1] / 255, bl = d[i + 2] / 255, mx = Math.max(r, g, bl), mn = Math.min(r, g, bl), l = (mx + mn) / 2, s = mx === mn ? 0 : (mx - mn) / (1 - Math.abs(2 * l - 1)); if (s > 0.18 && l > 0.12 && l < 0.85) { const w = 0.5 + s; R += r * w; G += g * w; B += bl * w; W += w; } }
        if (!W) return ok(null);
        let [h, s, l] = rgb2hsl(R / W, G / W, B / W); l = 0.19 + Math.min(Math.max(l, 0.15), 0.6) * 0.15; s = Math.min(Math.max(s, 0.22), 0.42); ok(hsl2hex(h, s, l));
      } catch (e) { ok(null); } };
      im.onerror = () => ok(null); im.src = b.cover;
    }));
  }
  function rgb2hsl(r, g, b) { const mx = Math.max(r, g, b), mn = Math.min(r, g, b); let h = 0, s = 0; const l = (mx + mn) / 2; if (mx !== mn) { const d = mx - mn; s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn); h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h /= 6; } return [h, s, l]; }
  function hsl2hex(h, s, l) { const f = (n) => { const k = (n + h * 12) % 12, a = s * Math.min(l, 1 - l), c = l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)); return Math.round(c * 255).toString(16).padStart(2, "0"); }; return "#" + f(0) + f(8) + f(4); }
  const hash = (s) => { let h = 7; for (const ch of String(s)) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return h; };

  // ===== صنع الكعب / الغلاف =====
  const pageW = (b) => { const p = +b.pages || 60; return Math.round(36 + Math.min(Math.max(p - 30, 0), 210) / 210 * 24); }; // 36–60px حسب عدد الصفحات
  function fitTitle(sp) { // تصغير العنوان حتى يتسع للكعب
    const t = sp.querySelector(".sp-t"); if (!t) return; let fs = parseFloat(getComputedStyle(t).fontSize) || 15; const min = 10.5;
    for (let i = 0; i < 12 && (t.scrollHeight > t.clientHeight + 1 || t.scrollWidth > t.clientWidth + 1) && fs > min; i++) { fs -= 0.75; t.style.fontSize = fs + "px"; }
  }
  const fitQ = new Set(); let fitT = 0;
  const queueFit = (sp) => { fitQ.add(sp); cancelAnimationFrame(fitT); fitT = requestAnimationFrame(() => { fitQ.forEach(fitTitle); fitQ.clear(); }); };

  function makeSpine(b, i, small) {
    const s = el("button", "spine"); s.type = "button"; s._b = b; s.dataset.path = bookPath(b);
    s.style.setProperty("--w", (small ? Math.round(pageW(b) * 0.72) : pageW(b)) + "px");
    s.style.setProperty("--hk", (0.9 + (hash(b.id || b.title) % 11) / 100).toFixed(2)); s.style.setProperty("--i", i);
    if (b.spine) s.style.setProperty("--c", b.spine); else spineFromCover(b).then((c) => c && s.style.setProperty("--c", c));
    const t = el("span", "sp-t", b.title); s.appendChild(t); s.appendChild(el("span", "sp-o"));
    if (isNew(b) && !small) s.appendChild(el("span", "sp-new", "جديد"));
    s.setAttribute("aria-label", b.title + (b.pages ? " — " + ar(b.pages) + " " + plural(b.pages, "page") : "")); s.title = b.title;
    return s;
  }
  function makeFace(b, i) {
    const f = el("button", "face"); f.type = "button"; f._b = b; f.dataset.path = bookPath(b); f.style.setProperty("--i", i);
    const im = new Image(); im.alt = ""; im.loading = "lazy"; im.decoding = "async"; im.src = b.cover || ""; im.onerror = () => { im.remove(); f.appendChild(el("span", "sp-t", b.title)); }; f.appendChild(im);
    if (isNew(b)) f.appendChild(el("span", "sp-new", "جديد"));
    f.setAttribute("aria-label", b.title); f.title = b.title; return f;
  }

  // ===== الرف الزخرفي في القسم الافتتاحي =====
  (function () {
    const row = $("wsRow"); if (!row || !books.length) { if ($("wallShelf")) $("wallShelf").hidden = true; return; }
    const W = Math.min(innerWidth, 760) - 40; const pick = []; let used = 0;
    const pool = GROUPS.flatMap((g) => inGrp(g)); // كتاب من كل مجموعة بالتناوب
    const per = GROUPS.map((g) => inGrp(g).slice()); let k = 0;
    while (pick.length < pool.length) { const q = per[k % per.length]; if (q.length) { const b = q.shift(); const w = Math.round(pageW(b) * 0.72) + 3; if (used + w > W) break; pick.push(b); used += w; } k++; if (k > 400) break; }
    pick.forEach((b, i) => { const s = makeSpine(b, i, true); if (i === pick.length - 1 && pick.length > 4) s.classList.add("tilt"); s.onclick = () => openSheet(b, pick, s); row.appendChild(s); });
    requestAnimationFrame(() => row.querySelectorAll(".spine").forEach(fitTitle));
  })();

  // ===== الخزانة =====
  const VIEW_KEY = "bc-view";
  let view = store.get(VIEW_KEY) === "spines" ? "spines" : "faces";
  const rows = [];
  const caseEl = $("case");
  function buildRows() {
    caseEl.querySelectorAll(".bc-row").forEach((r) => r.remove());
    rows.length = 0;
    GROUPS.forEach((g, gi) => {
      const list = inGrp(g);
      const row = el("article", "bc-row"); row.id = "shelf-" + (gi + 1); row.setAttribute("aria-label", g.name); row._g = g;
      const back = el("div", "bc-back");
      const pl = el("div", "plaque"); pl.appendChild(el("span", "pl-n", en(gi + 1))); pl.appendChild(el("h3", "", g.name)); const pc = el("span", "pl-c", en(list.length) + " " + plural(list.length, "book")); pl.appendChild(pc);
      back.appendChild(pl);
      if (g.desc) back.appendChild(el("p", "bc-desc", g.desc));
      const shelf = el("div", "books" + (view === "faces" ? " faces" : "")); shelf.setAttribute("role", "list");
      const items = list.map((b, i) => { const it = view === "faces" ? makeFace(b, i) : makeSpine(b, i); const slot = el("div", "slot"); slot.setAttribute("role", "listitem"); slot.appendChild(it); it._slot = slot; it._q = norm([b.title, g.name, ...catsOf(b)].join(" ")); it.onclick = () => openSheet(b, list, it); shelf.appendChild(slot); return it; });
      let tile = null, more = null;
      if (!list.length) shelf.appendChild(el("div", "bc-empty-row", "لا توجد كتب على هذا الرف حالياً"));
      else {
        // بطاقة «عرض الكل» في آخر الرف + زر أسفله: يظهران فقط إذا زادت الكتب عن عرض الرف
        tile = el("button", "more-tile"); tile.type = "button"; tile.hidden = true; tile.innerHTML = svg('<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>');
        tile.append(el("b", "", en(list.length)), el("span", "", "عرض كل كتب الرف")); shelf.appendChild(tile);
        shelf.appendChild(el("span", "bookend"));
      }
      back.appendChild(shelf);
      if (list.length) { const hint = el("div", "swipe-hint"); hint.innerHTML = svg('<path d="m15 6-6 6 6 6"/>', 2.2); hint.append("اسحب لرؤية بقية الكتب"); back.appendChild(hint); }
      back.appendChild(el("span", "row-fade l")); back.appendChild(el("span", "row-fade r"));
      if (list.length) { more = el("button", "row-more"); more.type = "button"; more.hidden = true; more.setAttribute("aria-expanded", "false"); more.setAttribute("aria-controls", "shelf-" + (gi + 1)); back.appendChild(more);
        const toggle = () => setOpen(row, !row.classList.contains("open")); more.onclick = toggle; tile.onclick = toggle; }
      row.appendChild(back); row.appendChild(el("div", "plank"));
      row._gi = gi; row._items = items; row._count = pc; row._list = list; row._shelf = shelf; row._more = more; row._tile = tile;
      if (openRows.has(g.name)) row.classList.add("open");
      caseEl.insertBefore(row, $("bcNone"));
      rows.push(row);
      shelf.addEventListener("scroll", () => edge(row), { passive: true });
    });
    rows.forEach((r) => { r._items.forEach((it) => it.classList.contains("spine") && queueFit(it)); edge(r); rowIO ? rowIO.observe(r) : r.classList.add("in"); });
    if (topList) addTopRow();
    filter();
  }
  function edge(row) { const s = row._shelf, max = s.scrollWidth - s.clientWidth; const x = Math.abs(s.scrollLeft); row.classList.toggle("ovr", max > 4 && x > 4); row.classList.toggle("ovl", max > 4 && x < max - 4);
    if (!row._more) return; const open = row.classList.contains("open") || row.classList.contains("solo"); if (row.classList.contains("solo")) { row._tile.hidden = true; row._more.hidden = true; return; } const over = max > 4 || open;
    row._tile.hidden = open || !(max > 4) ; row._more.hidden = !over || !!curQ;
    row._more.setAttribute("aria-expanded", String(open));
    if (open) { row._more.innerHTML = svg('<path d="m6 15 6-6 6 6"/>', 2.2); row._more.append("طيّ الرف"); }
    else { row._more.innerHTML = svg('<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>', 2); row._more.append("عرض كل الكتب"); row._more.appendChild(el("span", "rm-n", en(row._list.length))); }
    row._more.setAttribute("aria-label", open ? "طيّ رف " + row._g.name : "عرض كل كتب رف " + row._g.name + " — " + row._list.length);
    if (!open && max > 4 && !row._nudged && !RM && row.classList.contains("in") && !nudgedOnce) { row._nudged = true; nudgedOnce = true; nudge(row); } }
  let nudgedOnce = false;
  function nudge(row) { // حركة سحب خفيفة مرة واحدة: توضّح أن الرف فيه كتب أخرى
    const s = row._shelf; setTimeout(() => { s.scrollTo({ left: s.scrollLeft - 70, behavior: "smooth" }); setTimeout(() => s.scrollTo({ left: 0, behavior: "smooth" }), 650); }, 700); }
  const openRows = new Set();
  function setOpen(row, on) {
    row.classList.toggle("open", on); if (on) openRows.add(row._g.name); else openRows.delete(row._g.name);
    row._shelf.scrollLeft = 0; edge(row);
    if (!on) { const top = row.getBoundingClientRect().top; if (top < tbH() + 60) goTo(row); }
    else if (row._tile && document.activeElement === row._tile) row._items[0] && row._items[0].focus({ preventScroll: true });
  }
  addEventListener("resize", () => rows.forEach(edge), { passive: true });
  const rowIO = "IntersectionObserver" in window ? new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("in"); rowIO.unobserve(e.target); if (e.target._shelf) setTimeout(() => edge(e.target), 50); } }), { rootMargin: "0px 0px -10% 0px" }) : null;

  // شريط المجموعات: الضغط على مجموعة يعرض رفّها وحده مفتوحاً بكل كتبه، و«كل الرفوف» يعيد الخزانة كاملة
  const gn = $("gnIn"); let curG = null;
  const chip = (label, n, gi) => { const b = el("button"); b.type = "button"; b.append(document.createTextNode(label)); b.appendChild(el("small", "", en(n))); b.setAttribute("aria-pressed", "false"); b.onclick = () => pickGroup(gi, true); gn.appendChild(b); return b; };
  const allChip = chip("كل الرفوف", books.length, null);
  const gChips = GROUPS.map((g, gi) => chip(g.name, inGrp(g).length, gi));
  function setActive(b) { gn.querySelectorAll("button").forEach((x) => { x.classList.toggle("on", x === b); x.setAttribute("aria-pressed", String(x === b)); }); if (b) gn.scrollTo({ left: b.offsetLeft - (gn.clientWidth - b.offsetWidth) / 2, behavior: RM ? "auto" : "smooth" }); }
  const tbH = () => $("topbar").offsetHeight; document.documentElement.style.setProperty("--tb-h", tbH() + "px");
  function goTo(node) { if (!node) return; const y = node.getBoundingClientRect().top + scrollY - tbH() - $("gnav").offsetHeight - 8; scrollTo({ top: y, behavior: RM ? "auto" : "smooth" }); }
  const hashOf = (gi) => (gi == null ? location.pathname + location.search : "#shelf-" + (gi + 1));
  function pickGroup(gi, push) {
    if (gi === curG && push) { if (gi != null) goTo($("library")); return; }
    curG = gi; setActive(gi == null ? allChip : gChips[gi]);
    if ($("q").value) { $("q").value = ""; }
    if (push) { try { history.pushState({ shelf: gi == null ? 0 : gi + 1 }, "", hashOf(gi)); } catch (e) {} }
    filter();
    const head = $("libHead"); head.querySelector("h2").textContent = gi == null ? "خزانة الكتب" : GROUPS[gi].name;
    head.querySelector("p").textContent = gi == null ? "كل رفّ مجموعة علمية، والكتب مرتبة كما أعدّها المؤلف." : (GROUPS[gi].desc || "");
    $("backAll").hidden = gi == null;
    if (push || gi != null) goTo($("library"));
  }
  const groupFromHash = () => { const m = location.hash.match(/^#shelf-(\d+)$/); const i = m ? +m[1] - 1 : -1; return i >= 0 && i < GROUPS.length ? i : null; };
  addEventListener("popstate", () => { if (!sh.hidden) return; const gi = groupFromHash(); if (gi !== curG) pickGroup(gi, false); });
  setActive(allChip);
  addEventListener("scroll", () => {
    $("topbar").classList.toggle("stuck", scrollY > 40);
    const gnav = $("gnav"); gnav.classList.toggle("stuck", gnav.getBoundingClientRect().top <= tbH() + 1);
  }, { passive: true });

  // تبديل العرض: الكعوب / الأغلفة
  const vb = $("vtoggle").querySelectorAll("button");
  const paintV = () => vb.forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.v === view)));
  vb.forEach((b) => b.onclick = () => { if (view === b.dataset.v) return; view = b.dataset.v; store.set(VIEW_KEY, view); paintV(); buildRows(); });
  paintV();

  // ===== البحث =====
  let curQ = "";
  function filter() {
    const raw = $("q").value.trim(); curQ = norm(raw); let total = 0;
    rows.forEach((r) => { if (r._top) { r.hidden = !!curQ || curG != null; return; } const solo = curG != null && !curQ; r.classList.toggle("solo", solo && r._gi === curG); if (solo && r._gi !== curG) { r.hidden = true; return; } let n = 0; r._items.forEach((it) => { const on = !curQ || it._q.includes(curQ); it._slot.hidden = !on; if (on) n++; }); total += n; r.hidden = !!curQ && !n; r._count.textContent = curQ ? en(n) + " من " + en(r._list.length) : en(r._list.length) + " " + plural(r._list.length, "book"); edge(r); });
    $("bcNone").hidden = !curQ || total > 0;
    $("res2").hidden = !curQ; $("resN").textContent = ar(total); $("resQ").textContent = raw;
    $("sForm").classList.toggle("has", !!raw);
    $("gnav").hidden = !!curQ;
  }
  let qt;
  $("q").addEventListener("input", () => { if (curG != null && $("q").value.trim()) { curG = null; setActive(allChip); $("backAll").hidden = true; $("libHead").querySelector("h2").textContent = "خزانة الكتب"; } filter(); clearTimeout(qt); if ($("q").value.trim().length > 1) qt = setTimeout(() => { if ($("library").getBoundingClientRect().top > innerHeight * 0.55) goTo($("library")); }, 900); });
  $("sForm").addEventListener("submit", (e) => { e.preventDefault(); clearTimeout(qt); filter(); $("q").blur(); goTo($("library")); });
  $("qClear").onclick = () => { $("q").value = ""; filter(); $("q").focus(); };
  $("resClear").onclick = () => { $("q").value = ""; filter(); goTo($("library")); };
  $("tbSearch").onclick = () => { scrollTo({ top: 0, behavior: RM ? "auto" : "smooth" }); setTimeout(() => $("q").focus(), 380); };

  // ===== بطاقة الكتاب =====
  const sh = $("sheet"); let shList = [], shIdx = 0, shFrom = null, lastFocus = null, viaHistory = false;
  const progOf = (b) => { const p = parseInt(store.get("pos:" + b.file) || "0", 10); return p > 1 ? p : 0; };
  function paintSheet() {
    const b = shList[shIdx]; const g = grpOf(b);
    const cv = $("bsCover"); cv.innerHTML = ""; const im = new Image(); im.alt = ""; im.src = b.cover || ""; cv.appendChild(im);
    $("bsGrp").textContent = g ? g.name : (b.category || ""); $("bsGrp").hidden = !(g || b.category);
    $("bsTitle").textContent = b.title;
    const m = $("bsMeta"); m.innerHTML = "";
    if (b.pages) { const s = el("span"); s.innerHTML = svg('<path d="M6 3h9l4 4v14H6z"/><path d="M15 3v4h4"/>'); s.append(ar(b.pages) + " " + plural(b.pages, "page")); m.appendChild(s); }
    if (isNew(b)) { const s = el("span"); s.innerHTML = svg('<path d="M12 3l2.5 5.5L20 9l-4 4 1 6-5-3-5 3 1-6-4-4 5.5-.5z"/>'); s.append("أُضيف حديثاً"); m.appendChild(s); }
    const vw = sh._views && sh._views.get(b); if (vw) { const s = el("span"); s.innerHTML = svg('<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>'); s.append(en(vw) + " " + plural(vw, "view")); m.appendChild(s); }
    const p = progOf(b), pr = $("bsProg");
    if (p) { const tot = +b.pages || 0, pct = tot ? Math.min(100, Math.round(p / tot * 100)) : 0; pr.hidden = false; $("bsProgT").textContent = "وصلت إلى صفحة " + ar(p) + (tot ? " من " + ar(tot) : ""); $("bsProgB").style.width = pct + "%"; $("bsReadT").textContent = "تابع القراءة"; }
    else { pr.hidden = true; $("bsReadT").textContent = "اقرأ الكتاب"; }
    $("bsRead").href = readerUrl(b);
    const pv = shList[shIdx - 1], nx = shList[shIdx + 1];
    $("bsPrev").disabled = !pv; $("bsNext").disabled = !nx;
    $("bsPrevT").textContent = pv ? pv.title : ""; $("bsNextT").textContent = nx ? nx.title : "";
    $("bsPos").textContent = shList.length > 1 ? en(shIdx + 1) + " / " + en(shList.length) : "";
    document.querySelectorAll(".spine.pulled").forEach((x) => x.classList.remove("pulled"));
    const it = [...document.querySelectorAll('#case .spine, #case .face, #wsRow .spine')].find((x) => x._b === b && x.offsetParent); if (it) { if (it.classList.contains("spine")) it.classList.add("pulled"); shFrom = it; }
  }
  function openSheet(b, list, from) {
    shList = list && list.length ? list : [b]; shIdx = Math.max(0, shList.indexOf(b)); shFrom = from || null; lastFocus = document.activeElement;
    paintSheet(); sh.hidden = false; document.documentElement.style.overflow = "hidden";
    requestAnimationFrame(() => requestAnimationFrame(() => sh.classList.add("open")));
    setTimeout(() => $("bsRead").focus({ preventScroll: true }), RM ? 0 : 260);
    try { history.pushState({ bsheet: 1 }, ""); viaHistory = true; } catch (e) { viaHistory = false; }
  }
  function closeSheet(fromPop) {
    if (sh.hidden) return; sh.classList.remove("open"); document.documentElement.style.overflow = "";
    document.querySelectorAll(".spine.pulled").forEach((x) => x.classList.remove("pulled"));
    setTimeout(() => { sh.hidden = true; }, RM ? 0 : 380);
    if (!fromPop && viaHistory) { viaHistory = false; history.back(); }
    const back = shFrom && shFrom.offsetParent ? shFrom : lastFocus; if (back && back.focus) back.focus({ preventScroll: true });
  }
  addEventListener("popstate", () => { if (!sh.hidden) { viaHistory = false; closeSheet(true); } });
  $("bsX").onclick = () => closeSheet(); $("bsBack").onclick = () => closeSheet();
  $("bsPrev").onclick = () => { if (shIdx > 0) { shIdx--; paintSheet(); } };
  $("bsNext").onclick = () => { if (shIdx < shList.length - 1) { shIdx++; paintSheet(); } };
  document.addEventListener("keydown", (e) => {
    if (sh.hidden) return;
    if (e.key === "Escape") { e.preventDefault(); closeSheet(); }
    else if (e.key === "ArrowLeft") $("bsNext").click(); else if (e.key === "ArrowRight") $("bsPrev").click();
    else if (e.key === "Tab") { const f = [...sh.querySelectorAll("a[href],button:not([disabled])")].filter((x) => x.offsetParent); if (!f.length) return; const a = f[0], z = f[f.length - 1]; if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); } else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); } }
  });
  // سحب البطاقة للأسفل لإغلاقها (الجوال)
  (function () { const card = $("bsCard"); let y0 = null, dy = 0;
    card.addEventListener("touchstart", (e) => { if (card.scrollTop > 0 || innerWidth >= 720) return; y0 = e.touches[0].clientY; dy = 0; card.style.transition = "none"; }, { passive: true });
    card.addEventListener("touchmove", (e) => { if (y0 == null) return; dy = Math.max(0, e.touches[0].clientY - y0); card.style.transform = "translateY(" + dy + "px)"; }, { passive: true });
    card.addEventListener("touchend", () => { if (y0 == null) return; card.style.transition = ""; card.style.transform = ""; if (dy > 90) closeSheet(); y0 = null; });
    // سحب أفقي للتنقل بين كتب الرف
    let x0 = null; card.addEventListener("touchstart", (e) => { x0 = e.touches[0].clientX; }, { passive: true });
    card.addEventListener("touchend", (e) => { if (x0 == null) return; const dx = e.changedTouches[0].clientX - x0; x0 = null; if (Math.abs(dx) > 70 && Math.abs(dy) < 30) (dx > 0 ? $("bsNext") : $("bsPrev")).click(); });
  })();
  function toast(t) { const x = $("toast2"); x.textContent = t; x.classList.add("show"); clearTimeout(toast._t); toast._t = setTimeout(() => x.classList.remove("show"), 2300); }
  $("bsShare").onclick = async () => {
    const b = shList[shIdx]; const url = new URL(readerUrl(b), location.href).href; const text = "«" + b.title + "» — " + (site.authorName || site.author || "") + "\nاقرأه كاملاً بتقليب الصفحات:";
    if (navigator.share) { try { await navigator.share({ title: b.title, text, url }); return; } catch (e) { if (e && e.name === "AbortError") return; } }
    try { await navigator.clipboard.writeText(text + "\n" + url); toast("نُسخ رابط الكتاب"); } catch (e) { open("https://wa.me/?text=" + encodeURIComponent(text + "\n" + url), "_blank", "noopener"); }
  };

  // ===== كتب قيد الإعداد (اختياري) =====
  const soon = Array.isArray(data.upcoming) ? data.upcoming.filter((x) => x && x.title) : [];
  if (soon.length) {
    $("soon").hidden = false; $("soonH").textContent = site.upcomingTitle || "كتب قيد الإعداد";
    $("soonSub").textContent = ar(soon.length) + " " + plural(soon.length, "work") + " يعمل عليها المؤلف، وتُضاف للمكتبة فور اكتمالها.";
    soon.forEach((b) => { const c = el("div", "soon-card"); const fr = el("div", "soon-frame"); if (b.cover) { const im = new Image(); im.loading = "lazy"; im.alt = b.title; im.src = b.cover; fr.appendChild(im); } else fr.appendChild(el("div", "ph", b.title)); fr.appendChild(el("span", "soon-badge", "قيد الإعداد")); c.append(fr, el("h3", "", b.title)); $("soonRow").appendChild(c); });
  }

  // ===== على مكتبك (تابع القراءة) =====
  function paintCont() {
    const row = $("contRow"); row.innerHTML = "";
    const list = books.map((b) => ({ b, p: parseInt(store.get("pos:" + b.file) || "0", 10), t: parseInt(store.get("last:" + b.file) || "0", 10) })).filter((x) => x.p > 1 && x.t > 0).sort((a, z) => z.t - a.t).slice(0, 6);
    $("cont").hidden = !list.length; $("navCont").hidden = !list.length;
    list.forEach(({ b, p }) => {
      const a = el("a", "cont-card"); a.href = readerUrl(b);
      const img = new Image(); img.alt = ""; img.src = b.cover || ""; img.loading = "lazy";
      const info = el("div", "cont-info"); const total = b.pages || 0, pct = total ? Math.min(100, Math.round((p / total) * 100)) : 0;
      const pr = el("div", "prog"); const bar = el("i"); bar.style.width = pct + "%"; pr.appendChild(bar);
      info.append(el("b", "", b.title), el("span", "", "صفحة " + ar(p) + (total ? " من " + ar(total) : "")), pr);
      const x = el("button", "cont-x", "✕"); x.title = "إخفاء من القائمة"; x.setAttribute("aria-label", "إخفاء من القائمة");
      x.onclick = (e) => { e.preventDefault(); store.del("last:" + b.file); paintCont(); };
      a.append(img, info, x); row.appendChild(a);
    });
  }
  paintCont(); addEventListener("pageshow", paintCont);

  // ===== حسابات التواصل (site.social) =====
  (function () {
    const SOC = site.social || {}; const WHO = site.socialWho || "المؤلف";
    const IC = { youtube: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M23 7.2a3 3 0 0 0-2.1-2.1C19 4.6 12 4.6 12 4.6s-7 0-8.9.5A3 3 0 0 0 1 7.2 31 31 0 0 0 .5 12 31 31 0 0 0 1 16.8a3 3 0 0 0 2.1 2.1c1.9.5 8.9.5 8.9.5s7 0 8.9-.5a3 3 0 0 0 2.1-2.1 31 31 0 0 0 .5-4.8 31 31 0 0 0-.5-4.8ZM9.7 15.1V8.9l5.8 3.1-5.8 3.1Z"/></svg>', telegram: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M21.9 4.3 18.6 20c-.2 1.1-.9 1.4-1.8.9l-5-3.7-2.4 2.3c-.3.3-.5.5-1 .5l.4-5.1 9.2-8.3c.4-.4-.1-.6-.6-.2L6 13.5l-4.9-1.5c-1.1-.3-1.1-1.1.2-1.6L20.5 3c.9-.3 1.7.2 1.4 1.3Z"/></svg>', x: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M17.8 2.5h3.3l-7.2 8.2 8.5 10.8h-6.6l-5.2-6.7-5.9 6.7H1.4l7.7-8.8L1 2.5h6.8l4.7 6.1 5.3-6.1Zm-1.2 17.1h1.8L7.1 4.3H5.1l11.5 15.3Z"/></svg>', email: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M3 5h18a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1Zm9 7.2L4 7.3V17h16V7.3l-8 4.9Zm7.1-5.2H4.9L12 11.4 19.1 7Z"/></svg>', tiktok: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M16.6 2h-3.4v13.2a2.9 2.9 0 1 1-2.9-2.9c.3 0 .6 0 .9.1V8.9a6.4 6.4 0 1 0 5.4 6.3V8.6a8.2 8.2 0 0 0 4.8 1.5V6.7a4.8 4.8 0 0 1-4.8-4.7Z"/></svg>' };
    const NAMES = { youtube: "يوتيوب", telegram: "تيليقرام", email: "البريد الإلكتروني", x: "منصة X", tiktok: "تيك توك" };
    const KEYS = ["telegram", "youtube", "x", "tiktok", "email"].filter((k) => SOC[k]); if (!KEYS.length) return;
    const link = (k, cls, sub) => { const a = el("a", cls + " s-" + k); a.href = k === "email" ? "mailto:" + SOC[k] : SOC[k]; if (k !== "email") a.target = "_blank"; a.rel = "noopener"; a.innerHTML = IC[k]; const t = el("span", "s-t"); t.appendChild(el("b", "", NAMES[k])); if (sub) { const h = el("small", "", k === "email" ? SOC[k] : (String(SOC[k]).match(/(?:@|\.me\/|\.com\/)([A-Za-z0-9_.]+)\/?$/) || [, ""])[1]); h.dir = "ltr"; t.appendChild(h); } a.appendChild(t); a.setAttribute("aria-label", NAMES[k]); return a; };
    const LBL = "تواصل مع " + WHO; const hs = $("hSocial"); hs.appendChild(el("span", "hs-l", LBL)); KEYS.forEach((k) => hs.appendChild(link(k, "hs-a", false))); hs.hidden = false;
    $("fSocT").textContent = LBL; KEYS.forEach((k) => { const li = el("li"); li.appendChild(link(k, "fs-a", true)); $("fSocList").appendChild(li); }); $("fSocial").hidden = false; document.querySelector(".foot-in").classList.add("has-soc");
  })();

  // ===== التذييل =====
  GROUPS.forEach((g, gi) => { const li = el("li"); const a = el("a", "", g.name); a.href = "#shelf-" + (gi + 1); a.onclick = (e) => { e.preventDefault(); pickGroup(gi, true); }; li.appendChild(a); $("fCats").appendChild(li); });
  const foot = $("foot"); foot.appendChild(el("span", "hint", "اضغط على أي كتاب في الرف لتسحبه وتقرأه."));
  if (site.preparedDate) { const d = new Date(site.preparedDate + "T12:00:00"); const pr = el("div", "prep"); pr.innerHTML = "تاريخ الإعداد:<br>"; pr.appendChild(document.createTextNode(isNaN(d) ? site.preparedDate : fmtH2(d) + " — " + fmtG(d))); foot.insertBefore(pr, foot.querySelector(".hint")); }

  // ===== الإحصاءات (تعمل عند ضبط site.counter) =====
  let topList = null;
  function addTopRow() {
    caseEl.querySelectorAll(".bc-row.top").forEach((r) => r.remove());
    const row = el("article", "bc-row top in"); row._top = true; row.id = "top"; row.setAttribute("aria-label", "الأكثر قراءة");
    const back = el("div", "bc-back"); const pl = el("div", "plaque"); pl.appendChild(el("span", "pl-n", "★")); pl.appendChild(el("h3", "", "الأكثر قراءة")); back.appendChild(pl);
    const shelf = el("div", "books" + (view === "faces" ? " faces" : "")); topList.forEach((b, i) => { const it = view === "faces" ? makeFace(b, i) : makeSpine(b, i); it.onclick = () => openSheet(b, topList, it); shelf.appendChild(it); if (it.classList.contains("spine")) queueFit(it); }); shelf.appendChild(el("span", "bookend"));
    back.appendChild(shelf); row.append(back, el("div", "plank")); row._items = []; row._shelf = shelf; caseEl.insertBefore(row, caseEl.querySelector(".bc-row"));
  }
  const gc = site.counter || "";
  if (gc) {
    track(gc, "/", plain(site.title));
    $("stBooks").textContent = en(books.length); $("stBooks").nextElementSibling.textContent = plural(books.length, "book");
    const countUp = (e, to, word) => { if (word && e.nextElementSibling) e.nextElementSibling.textContent = plural(to, word); const t0 = performance.now(); const step = (t) => { const k = Math.min(1, (t - t0) / 900); e.textContent = en(Math.round(to * (1 - Math.pow(1 - k, 3)))); if (k < 1) requestAnimationFrame(step); }; requestAnimationFrame(step); };
    const loadCountries = async () => { const info = window.Lib.repoInfo(); const urls = []; if (info) urls.push(`https://raw.githubusercontent.com/${info.owner}/${info.repo}/main/stats.json?t=${Date.now()}`); urls.push("stats.json?t=" + Date.now()); for (const u of urls) { try { const r = await fetch(u, { cache: "no-store" }); if (r.ok) return await r.json(); } catch (e) {} } return null; };
    const d28 = new Date(Date.now() - 29 * 86400000).toISOString().slice(0, 10);
    const SX = { books, views: null, stats: null, total: 0, last28: 0, today: null }; let sxFiles;
    const loadSx = () => sxFiles || (sxFiles = Promise.all([
      new Promise((ok, no) => { const l = document.createElement("link"); l.rel = "stylesheet"; l.href = "assets/stats.css?v=3"; l.onload = ok; l.onerror = no; document.head.appendChild(l); }),
      new Promise((ok, no) => { const s = document.createElement("script"); s.src = "assets/stats.js?v=4"; s.onload = ok; s.onerror = no; document.head.appendChild(s); }),
    ]).catch((e) => { sxFiles = null; throw e; }));
    const openSx = () => { const b = $("stMore"); b.classList.add("busy"); loadSx().then(() => window.StatsPanel.open(SX)).catch(() => {}).finally(() => b.classList.remove("busy")); };
    const SXH = "#" + (site.statsKey || "إحصاءات"); window.__statsKey = site.statsKey || ""; if (site.statsKey) $("stMore").hidden = true;
    $("stMore").addEventListener("click", openSx);
    addEventListener("popstate", () => { let h = ""; try { h = decodeURIComponent(location.hash); } catch (e) {} if (h === SXH && !(window.StatsPanel && document.querySelector(".sx:not([hidden])"))) openSx(); });
    const td = new Date(); const todayIso = td.getFullYear() + "-" + String(td.getMonth() + 1).padStart(2, "0") + "-" + String(td.getDate()).padStart(2, "0");
    Promise.all([hits(gc, "TOTAL"), loadCountries(), hits(gc, "TOTAL", d28), hits(gc, "TOTAL", todayIso)]).then(([n, st, n28, nT]) => {
      const total = Math.max(n || 0, (st && st.total) || 0); Object.assign(SX, { stats: st || {}, total, last28: Math.min(total, Math.max(n28 || 0, (st && st.last28) || 0)), today: nT });
      try { if (decodeURIComponent(location.hash) === SXH) openSx(); } catch (e) {}
      if (!total) return; $("stats").hidden = false; countUp($("stVisitors"), total, "visitor");
      const last = SX.last28; if (last) { $("st28Box").hidden = false; countUp($("st28"), last, "visitor"); }
      const ARAB = new Set(["SA","AE","KW","QA","BH","OM","YE","IQ","SY","JO","LB","PS","EG","SD","LY","TN","DZ","MA","MR","SO","DJ","KM"]);
      const arabOnly = !!site.statsArabOnly; // عرض الدول العربية فقط في الصفحة (اللوحة التفصيلية الخاصة تبقى بكل الدول)
      const list = (st && Array.isArray(st.countries) ? st.countries : []).filter((c) => c && c.code && c.count > 0 && (!arabOnly || ARAB.has(String(c.code).toUpperCase()))); if (!list.length) return;
      if (arabOnly) { const sub = document.querySelector("#stCountryBox .st-sub"); if (sub) sub.textContent = "الزوار من الدول العربية"; }
      let names; try { names = new Intl.DisplayNames(["ar"], { type: "region" }); } catch (e) {}
      const sum = list.reduce((a, c) => a + c.count, 0); $("stCountries").textContent = en(list.length); $("stCountries").nextElementSibling.textContent = plural(list.length, "country") + (arabOnly ? " عربية" : ""); $("stCountriesChip").hidden = false;
      list.sort((a, b) => b.count - a.count).slice(0, 6).forEach((c, i) => { const li = document.createElement("li"); let nm = c.code; try { nm = (names && names.of(c.code.toUpperCase())) || c.name || c.code; } catch (e) { nm = c.name || c.code; } li.innerHTML = '<span class="cn"></span><span class="bar"><i></i></span><span class="cv" dir="ltr"></span>'; li.querySelector(".cn").textContent = nm; li.querySelector(".cv").textContent = Math.round((c.count / sum) * 100) + "%"; setTimeout(() => (li.querySelector("i").style.width = Math.max(3, Math.round((c.count / sum) * 100)) + "%"), 120 + i * 90); $("stCountryList").appendChild(li); });
      $("stCountryBox").hidden = false;
    });
    (async () => { const views = new Map(); SX.views = views; sh._views = views; const queue = books.slice();
      const worker = async () => { while (queue.length) { const b = queue.shift(); views.set(b, (await hits(gc, bookPath(b))) || 0); } };
      await Promise.all([worker(), worker(), worker(), worker()]);
      const top = books.filter((b) => views.get(b) > 0).sort((x, y) => views.get(y) - views.get(x)).slice(0, 8);
      if (top.length >= 3) { topList = top; addTopRow(); filter(); }
    })();
  }

  // ===== البدء =====
  buildRows();
  const io = "IntersectionObserver" in window ? new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } }), { rootMargin: "0px 0px -8% 0px" }) : null;
  document.querySelectorAll(".rv2").forEach((x) => (io ? io.observe(x) : x.classList.add("in")));
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { document.querySelectorAll(".spine").forEach(fitTitle); rows.forEach(edge); });
  { const gi = groupFromHash(); if (gi != null) setTimeout(() => pickGroup(gi, false), 60); }
  $("backAll").onclick = () => { if (history.state && history.state.shelf) history.back(); else pickGroup(null, true); };
  // فتح كتاب مباشرة: ‎#b/المعرّف
  const m = decodeURIComponent(location.hash).match(/^#b\/(.+)$/); if (m) { const b = books.find((x) => x.id === m[1]); if (b) openSheet(b, inGrp(grpOf(b) || GROUPS[0]), null); }
})();
