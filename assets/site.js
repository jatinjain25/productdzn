// productdzn: interactions.
// Command menu (⌘K), lesson player, plan builder, AI pattern demos, curriculum and toolkit filters, inspect mode.
// Component behaviour follows Glaze from design.how (MIT): roving radios, one open disclosure, toasts that confirm.

// Lesson pages sit one folder down (lessons/). They reach the site's own files through this prefix: "" on the top
// pages, "../" on a lesson page. Read from this script's own address, so no page has to say where it is.
const SITE_ROOT = (document.querySelector('script[src*="assets/site.js"]')?.getAttribute("src") || "").replace(/assets\/site\.js.*$/, "");
const atRoot = (u) => (/^(https?:|\/|#|mailto:)/.test(u) ? u : SITE_ROOT + u);

(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const root = document.documentElement;
  // Jobs, pricing, what you get and the reviews moved off the course page (2026-12-09), and so did the
  // curriculum: each phase has its own page. Old links still land, on the right page.
  if (/(^|\/)course(\.html)?$/.test(location.pathname)) {
    const MOVED = { "#jobs": "jobs.html", "#price": "pricing.html", "#included": "pricing.html#included", "#reviews": "pricing.html#reviews" };
    // the page a module lives on: its phase, read from the curriculum in the page's <template>
    const pageOf = (mod) => {
      const sec = document.getElementById("curriculum-src")?.content.getElementById(`module-${mod}`)?.closest("section.phase");
      return sec ? `phase-${sec.id.slice(6)}.html` : null;
    };
    const target = (h) => {
      if (MOVED[h]) return MOVED[h];
      let m;
      if ((m = h.match(/^#phase-(\d)$/))) return `phase-${m[1]}.html`;
      if ((m = h.match(/^#module-(\d+)$/))) { const p = pageOf(m[1]); return p && `${p}${h}`; }
      if ((m = h.match(/^#lesson-(\d+)-\d+$/))) { const p = pageOf(m[1]); return p && `${p}${h}`; }
      return null;
    };
    const moved = () => { const to = target(location.hash); if (to) location.replace(to); return !!to; };
    addEventListener("hashchange", moved);
    if (moved()) return;
  }
  root.classList.remove("no-js");
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const isMac = /Mac|iPhone|iPad|iPod/i.test(navigator.platform || navigator.userAgent);
  if (!isMac) $$("[data-mod]").forEach((k) => (k.textContent = "Ctrl"));
  const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  const norm = (s) => String(s ?? "").toLowerCase();
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const typing = (el) => !!el && (el.isContentEditable || el.tagName === "TEXTAREA" || el.tagName === "SELECT" ||
    (el.tagName === "INPUT" && !["checkbox", "radio", "button", "submit"].includes(el.type)));
  const CHECK = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3.5 8.5l3 3 6-7" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const PLAY = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 2.5v11l9-5.5z" fill="currentColor"/></svg>';

  // ---------- toast ----------
  const toastEl = $("[data-toast]");
  let toastT;
  const toast = (msg, ok = true) => {
    if (!toastEl) return;
    toastEl.innerHTML = (ok ? CHECK : "") + `<span>${esc(msg)}</span>`;
    toastEl.classList.add("show");
    clearTimeout(toastT);
    toastT = setTimeout(() => toastEl.classList.remove("show"), 2400);
  };
  const copy = async (text, done) => {
    try { await navigator.clipboard.writeText(text); toast(done); }
    catch { toast("Couldn't copy. Select the text instead.", false); }
  };

  // ---------- nav ----------
  const navEl = $("[data-nav]");
  const onScroll = () => navEl?.classList.toggle("is-scrolled", scrollY > 4);
  addEventListener("scroll", onScroll, { passive: true });
  onScroll();
  const menuBtn = $("[data-menu]");
  const menu = $("#menu");
  const setMenu = (open) => { if (!menu) return; menu.hidden = !open; menuBtn.setAttribute("aria-expanded", String(open)); };
  menuBtn?.addEventListener("click", () => setMenu(menu.hidden));
  menu?.addEventListener("click", (e) => { if (e.target.closest("a")) setMenu(false); });

  // ---------- disclosures ----------
  // FAQ keeps one answer open.
  $$(".faq").forEach((f) => f.addEventListener("toggle", (e) => {
    if (e.target.open) $$("details", f).forEach((d) => d !== e.target && (d.open = false));
  }, true));
  // A hash that points inside a closed <details> (a module, a lesson, an answer) opens it.
  const openHash = () => {
    const h = location.hash;
    if (!h || h.length < 2) return;
    let el;
    try { el = document.querySelector(h); } catch { return; }
    if (!el) return;
    let d = el.tagName === "DETAILS" ? el : el.closest("details");
    if (!d && !el.classList.contains("lrow")) return;
    while (d) { d.open = true; d = d.parentElement?.closest("details"); }
    const ld = el.classList.contains("lrow") && el.querySelector("details.ld");
    if (ld) ld.open = true;
    if (el.classList.contains("lrow")) { el.classList.remove("is-hit"); void el.offsetWidth; el.classList.add("is-hit"); }
    requestAnimationFrame(() => el.scrollIntoView({ block: el.classList.contains("lrow") ? "center" : "start" }));
  };
  openHash();
  addEventListener("hashchange", openHash);

  // ---------- radios (segmented controls) ----------
  const radios = (group, onPick) => {
    const bs = $$('[role="radio"]', group);
    const pick = (b, focus) => {
      bs.forEach((x) => { const on = x === b; x.setAttribute("aria-checked", String(on)); x.tabIndex = on ? 0 : -1; });
      if (focus) b.focus();
      onPick(b);
    };
    group.addEventListener("click", (e) => { const b = e.target.closest('[role="radio"]'); if (b) pick(b); });
    group.addEventListener("keydown", (e) => {
      const i = bs.indexOf(document.activeElement);
      if (i < 0) return;
      const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
      if (!step) return;
      e.preventDefault();
      pick(bs[(i + step + bs.length) % bs.length], true);
    });
    return { buttons: bs, pick };
  };

  // ---------- lessons: player dialog and inline video ----------
  const VIDEO_ORIGIN = "https://driubgkasgsqtezm.public.blob.vercel-storage.com";
  const vurl = (p) => (p && p.startsWith("/videos/") ? VIDEO_ORIGIN + p : p);
  const LESSONS = JSON.parse($("#lesson-data")?.textContent || "{}");
  const toSec = (t) => String(t).split(":").reduce((a, n) => a * 60 + Number(n), 0);
  const chapterList = (l, onPick) => {
    const ul = document.createElement("ul");
    ul.className = "chapters";
    (l.chapters || []).forEach((c) => {
      const li = document.createElement("li");
      const b = document.createElement("button");
      b.type = "button";
      b.innerHTML = `<span class="t">${esc(c.at)}</span><span>${esc(c.title)}</span>`;
      b.addEventListener("click", () => onPick(toSec(c.at)));
      li.appendChild(b);
      ul.appendChild(li);
    });
    return ul;
  };
  const player = $("dialog.player");
  const openLesson = (id) => {
    const l = LESSONS[id];
    if (!l || !player) return false;
    const v = $("video", player);
    v.src = vurl(l.src);
    v.poster = vurl(l.poster);
    $("[data-p-title]", player).textContent = l.title;
    $("[data-p-meta]", player).textContent = `Lesson ${id} · ${l.module} · ${l.duration}`;
    $("[data-p-chapters]", player).replaceChildren(chapterList(l, (t) => { v.currentTime = t; v.play().catch(() => {}); }));
    player.showModal();
    v.play().catch(() => {});
    return true;
  };
  document.addEventListener("click", (e) => {
    const b = e.target.closest("[data-lesson]");
    if (b && openLesson(b.dataset.lesson)) e.preventDefault();
  });
  if (player) {
    $("[data-close]", player)?.addEventListener("click", () => player.close());
    player.addEventListener("click", (e) => { if (e.target === player) player.close(); });
    player.addEventListener("close", () => { const v = $("video", player); v.pause(); v.removeAttribute("src"); v.load(); });
  }
  $$("[data-inline-lesson]").forEach((frame) => {
    const l = LESSONS[frame.dataset.inlineLesson];
    if (!l) return;
    const img = $("img", frame);
    if (img) img.src = vurl(l.poster);
    $(".big-play", frame)?.addEventListener("click", () => {
      const v = document.createElement("video");
      Object.assign(v, { controls: true, playsInline: true, poster: vurl(l.poster), src: vurl(l.src) });
      frame.replaceChildren(v);
      v.play().catch(() => {});
    });
  });

  // ---------- command menu (⌘K) ----------
  const cmdk = $("dialog.cmdk");
  const cin = cmdk && $("[data-cmdk-input]", cmdk);
  const clist = cmdk && $("[data-cmdk-list]", cmdk);
  const ccount = cmdk && $("[data-cmdk-count]", cmdk);
  let INDEX = null;
  let items = [];
  let sel = 0;
  const loadIndex = async () => {
    if (INDEX) return INDEX;
    try { INDEX = await (await fetch(SITE_ROOT + "assets/search.json")).json(); }
    catch { INDEX = { pages: [], modules: [], lessons: [], kit: [] }; }
    return INDEX;
  };
  const score = (q, fields) => {
    let s = 0;
    for (const w of q) {
      let hit = 0;
      for (const [txt, wt] of fields) {
        const t = norm(txt);
        const i = t.indexOf(w);
        if (i >= 0) hit = Math.max(hit, wt * (i === 0 || /[\s(.,:-]/.test(t[i - 1]) ? 2 : 1));
      }
      if (!hit) return 0;
      s += hit;
    }
    return s;
  };
  const reEsc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const hl = (text, q) => {
    if (!q.length) return esc(text);
    const re = new RegExp(`(${q.filter((w) => w.length > 1).map(reEsc).join("|") || "$^"})`, "gi");
    return String(text).split(re).map((part, i) => (i % 2 ? `<mark>${esc(part)}</mark>` : esc(part))).join("");
  };
  const top = (arr, q, fields, n) => arr.map((x) => [score(q, fields(x)), x]).filter(([s]) => s > 0).sort((a, b) => b[0] - a[0]).slice(0, n).map(([, x]) => x);
  const kitGrid = $("[data-kit-grid]");
  const act = (it) => {
    if (!it) return;
    if (it.kind === "lesson" && !it.x.u && it.x.f && LESSONS[it.x.id]) { cmdk.close(); openLesson(it.x.id); return; }
    if (it.kind === "kit" && kitGrid) { cmdk.close(); openKit?.(it.x.s); return; }
    cmdk.close();
    location.href = atRoot(it.href);
  };
  const renderCmdk = () => {
    const raw = cin.value.trim();
    const q = norm(raw).split(/\s+/).filter(Boolean);
    const I = INDEX;
    const groups = [];
    const lessonHref = (l) => l.u || `course.html#lesson-${l.id.replace(".", "-")}`;
    if (!q.length) {
      groups.push(["Go to", I.pages.slice(0, 5).map((x) => ({ kind: "page", x, href: x.u }))]);
      groups.push(["Free lessons to start with", I.lessons.filter((l) => l.f).filter((_, i) => [0, 7, 19, 20].includes(i)).map((x) => ({ kind: "lesson", x, href: lessonHref(x) }))]);
    } else {
      groups.push(["Pages", top(I.pages, q, (x) => [[x.t, 3], [x.s, 1]], 4).map((x) => ({ kind: "page", x, href: x.u }))]);
      groups.push(["Modules", top(I.modules, q, (x) => [[x.t, 3], [`module ${x.n}`, 3]], 4).map((x) => ({ kind: "module", x, href: `course.html#module-${x.n}` }))]);
      groups.push(["Lessons", top(I.lessons, q, (x) => [[x.t, 3], [x.id, 3], [x.c, 1], [x.m, 1]], 8).map((x) => ({ kind: "lesson", x, href: lessonHref(x) }))]);
      groups.push(["Toolkit", top(I.kit, q, (x) => [[x.t, 3], [x.l, 1], [x.g, 1]], 5).map((x) => ({ kind: "kit", x, href: `toolkit.html#tool-${x.s}` }))]);
    }
    items = [];
    let html = "";
    for (const [label, list] of groups) {
      if (!list.length) continue;
      html += `<div class="cmdk-g" role="presentation">${esc(label)}</div>`;
      for (const it of list) {
        const i = items.push(it) - 1;
        const x = it.x;
        let l = "", b = "", s = "", r = "";
        if (it.kind === "page") { l = "Page"; b = x.t; s = x.s; }
        if (it.kind === "module") { l = `M${String(x.n).padStart(2, "0")}`; b = x.t; s = x.s; }
        if (it.kind === "lesson") { l = x.id; b = x.t; s = `${x.m} · ${x.c}`; r = (x.f ? '<span class="badge free">Free</span>' : "") + esc(x.d); }
        if (it.kind === "kit") { l = "Tool"; b = x.t; s = `${x.g} · ${x.l}`; r = x.f ? '<span class="badge free">Free</span>' : ""; }
        html += `<div class="cmdk-i" role="option" id="cmdk-o${i}" data-i="${i}" aria-selected="false"><span class="ci-l">${esc(l)}</span><span class="ci-b"><b>${hl(b, q)}</b><span>${hl(s, q)}</span></span><span class="ci-r">${r}</span></div>`;
      }
    }
    clist.innerHTML = html || `<p class="cmdk-empty">Nothing matches “${esc(raw)}”. Try “agents”, “research” or “portfolio”.</p>`;
    ccount.textContent = q.length ? `${items.length} result${items.length === 1 ? "" : "s"}` : `${I.lessons.length} lessons · ${I.modules.length} modules · ${I.kit.length} tools`;
    select(0);
  };
  const select = (i) => {
    if (!items.length) { cin.removeAttribute("aria-activedescendant"); return; }
    sel = (i + items.length) % items.length;
    $$(".cmdk-i", clist).forEach((el) => el.setAttribute("aria-selected", String(+el.dataset.i === sel)));
    const el = $(`#cmdk-o${sel}`, clist);
    cin.setAttribute("aria-activedescendant", el.id);
    el.scrollIntoView({ block: "nearest" });
  };
  const openCmdk = async () => {
    if (!cmdk || cmdk.open) return;
    setMenu(false);
    cin.value = "";
    cmdk.showModal();
    cin.focus();
    await loadIndex();
    renderCmdk();
  };
  if (cmdk) {
    $$("[data-cmdk-open]").forEach((b) => b.addEventListener("click", openCmdk));
    cin.addEventListener("input", () => INDEX && renderCmdk());
    cin.addEventListener("keydown", (e) => {
      if (e.key === "ArrowDown") { e.preventDefault(); select(sel + 1); }
      else if (e.key === "ArrowUp") { e.preventDefault(); select(sel - 1); }
      else if (e.key === "Enter") { e.preventDefault(); act(items[sel]); }
    });
    clist.addEventListener("pointermove", (e) => { const o = e.target.closest(".cmdk-i"); if (o && +o.dataset.i !== sel) select(+o.dataset.i); });
    clist.addEventListener("click", (e) => { const o = e.target.closest(".cmdk-i"); if (o) act(items[+o.dataset.i]); });
    cmdk.addEventListener("click", (e) => { if (e.target === cmdk) cmdk.close(); });
  }

  // ---------- plan builder ----------
  const planner = $("[data-planner]");
  if (planner && $("#plan-data")) {
    const PD = JSON.parse($("#plan-data").textContent);
    const start = $("[data-start]", planner);
    const rowsEl = $("[data-pl-rows]", planner);
    const note = $("[data-pl-note]", planner);
    const endEl = $("[data-pl-end]", planner);
    const lenEl = $("[data-pl-len]", planner);
    let who = $('[aria-checked="true"]', planner)?.dataset.who || "pro";
    let plan = [];
    const pad = (n) => String(n).padStart(2, "0");
    const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
    const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
    const parse = (v) => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v || ""); return m ? new Date(+m[1], +m[2] - 1, +m[3]) : null; };
    const short = (d) => d.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });
    const long = (d) => d.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", year: "numeric" });
    const monday = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return addDays(d, (8 - d.getDay()) % 7); };
    start.value = iso(monday());
    start.min = iso(new Date());
    const render = () => {
      const s = parse(start.value) || monday();
      let k = 0;
      plan = [];
      rowsEl.innerHTML = PD.phases.map((p) => {
        if (who === "pro" && p.skippable) {
          return `<li class="pr is-skip" data-ph="${p.n}"><span class="pr-d"><b>Skipped</b><span>after the day-1 check</span></span><div class="pr-b"><h3>${esc(p.title)}</h3><p>Pass the five-question check and you start at Phase 2.</p></div><span class="pr-n">Phase ${p.n}</span></li>`;
        }
        const a = addDays(s, k * PD.days);
        const b = addDays(a, PD.days - 1);
        plan.push({ ...p, a, b, day: k * PD.days + 1 });
        k++;
        const ship = p.ship.length ? `<p class="pr-ship">You ship: ${p.ship.map(esc).join(", ")}</p>` : "";
        return `<li class="pr" data-ph="${p.n}"><span class="pr-d"><b>${short(a)}</b><span>to ${short(b)}</span></span><div class="pr-b"><h3>${p.icon ? `<svg class="ico" aria-hidden="true"><use href="#i-${p.icon}"/></svg>` : ""}${esc(p.title)}</h3><p>${esc(p.line)}</p>${ship}</div><span class="pr-n">Days ${(k - 1) * PD.days + 1}–${k * PD.days}</span></li>`;
      }).join("");
      const last = plan[plan.length - 1];
      endEl.textContent = long(last.b);
      lenEl.textContent = `${plan.length * PD.days} days`;
    };
    radios($("[data-who-group]", planner), (b) => { who = b.dataset.who; note.textContent = b.dataset.note; render(); });
    start.addEventListener("change", render);
    const icsText = () => {
      const ymd = (d) => `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}`;
      const txt = (s) => String(s).replace(/([\\;,])/g, "\\$1").replace(/\n/g, "\\n");
      const fold = (line) => line.match(/.{1,73}/g).join("\r\n ");
      const stamp = new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d+/, "");
      const ev = plan.flatMap((p) => [
        "BEGIN:VEVENT", `UID:${ymd(p.a)}-phase-${p.n}@productdzn`, `DTSTAMP:${stamp}`,
        `DTSTART;VALUE=DATE:${ymd(p.a)}`, `DTEND;VALUE=DATE:${ymd(addDays(p.b, 1))}`,
        `SUMMARY:${txt(`productdzn · Phase ${p.n}: ${p.title}`)}`,
        `DESCRIPTION:${txt(`${p.line}${p.ship.length ? `\nYou ship: ${p.ship.join(", ")}` : ""}\nModules: ${p.mods.join(", ")}`)}`,
        "END:VEVENT",
      ]);
      return ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//productdzn//90-day plan//EN", "CALSCALE:GREGORIAN", ...ev, "END:VCALENDAR"].map(fold).join("\r\n") + "\r\n";
    };
    $("[data-pl-ics]", planner).addEventListener("click", () => {
      const a = document.createElement("a");
      a.href = URL.createObjectURL(new Blob([icsText()], { type: "text/calendar" }));
      a.download = "productdzn-90-day-plan.ics";
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 4000);
      toast("Calendar file downloaded");
    });
    $("[data-pl-copy]", planner).addEventListener("click", () => {
      const lines = plan.map((p) => `${short(p.a)} to ${short(p.b)}: Phase ${p.n}, ${p.title}${p.ship.length ? ` (you ship: ${p.ship.join(", ")})` : ""}`);
      copy(`My productdzn plan\n${lines.join("\n")}\nPortfolio live by ${long(plan[plan.length - 1].b)}`, "Plan copied");
    });
    render();
  }

  // ---------- AI pattern demos: switch states, or play through them ----------
  $$("[data-demo]").forEach((demo) => {
    const group = $(".seg", demo);
    if (!group) return;
    const r = radios(group, (b) => (demo.dataset.state = b.dataset.set));
    const playBtn = $("[data-play]", demo);
    playBtn?.addEventListener("click", async () => {
      if (demo.dataset.playing) return;
      demo.dataset.playing = "1";
      playBtn.textContent = "Playing";
      for (const b of r.buttons) { r.pick(b); await wait(reduce ? 900 : 1800); }
      delete demo.dataset.playing;
      playBtn.textContent = "Play states";
    });
  });

  // ---------- curriculum: search, free only, the module in view, list or grid ----------
  // Modules are <section class="mod"> since 2026-12-09; <details class="mod"> still works.
  const cq = $("[data-cur-q]");
  const cfree = $("[data-cur-free]");
  let applyCur = null;
  if (cfree) {
    const rows = $$(".lrow");
    const mods = $$(".mod[id^='module-']");
    const phases = $$("section.phase");
    const count = $("[data-cur-count]");
    const empty = $("[data-cur-empty]");
    const opened = new Map(mods.map((m) => [m, m.open]));
    let was = false;
    applyCur = () => {
      const words = norm(cq?.value).split(/\s+/).filter(Boolean);
      const fo = cfree.checked;
      const on = !!(words.length || fo);
      let n = 0;
      rows.forEach((r) => {
        const ok = (!fo || r.hasAttribute("data-free")) && words.every((w) => r.dataset.q.includes(w));
        r.hidden = !ok;
        if (ok) n++;
      });
      mods.forEach((m) => {
        const any = $$(".lrow", m).some((r) => !r.hidden);
        m.hidden = on && !any;
        if (m.tagName === "DETAILS") {
          if (on) m.open = any;
          else if (was) m.open = opened.get(m);
        }
        // the module's line in the tree hides, its tile in the structure grid dims
        const num = m.id.slice(7);
        $$(`.ct-mods [data-mod="${num}"]`).forEach((li) => (li.hidden = m.hidden));
        $$(`.cs-tile[data-mod="${num}"]`).forEach((t) => {
          t.toggleAttribute("data-off", m.hidden);
          if (m.hidden) { t.setAttribute("aria-disabled", "true"); t.tabIndex = -1; }
          else { t.removeAttribute("aria-disabled"); t.removeAttribute("tabindex"); }
        });
      });
      phases.forEach((p) => {
        p.hidden = on && !$$(".mod", p).some((m) => !m.hidden);
        const li = $(`.ctree > li[data-ph="${p.dataset.ph}"]`);
        if (li) li.hidden = p.hidden;
      });
      count.textContent = n;
      empty.hidden = n > 0;
      was = on;
    };
    cq?.addEventListener("input", applyCur);
    cfree.addEventListener("change", applyCur);
    const freeFromHash = () => {
      if (location.hash !== "#free") return;
      cfree.checked = true;
      applyCur();
      $("#free")?.scrollIntoView({ block: "start" });
    };
    freeFromHash();
    addEventListener("hashchange", freeFromHash);
  }
  // The tree on the left follows the module on screen. It scrolls itself, never the page.
  const tree = $(".ctree");
  if (tree && "IntersectionObserver" in window) {
    const side = tree.closest(".cur-side");
    const byId = new Map($$('.ct-mods a[href^="#"]', tree).map((a) => [a.getAttribute("href").slice(1), a]));
    let on = null;
    const io = new IntersectionObserver((entries) => entries.forEach((e) => {
      if (!e.isIntersecting) return;
      const a = byId.get(e.target.id);
      if (!a || a === on) return;
      on?.classList.remove("on");
      on?.removeAttribute("aria-current");
      a.classList.add("on");
      a.setAttribute("aria-current", "location");
      on = a;
      const d = a.closest("details");
      if (d && !d.open) d.open = true;
      if (side && side.scrollHeight > side.clientHeight) {
        const top = a.getBoundingClientRect().top - side.getBoundingClientRect().top;
        if (top < 24 || top > side.clientHeight - 48) side.scrollTop = Math.max(0, side.scrollTop + top - side.clientHeight / 3);
      }
    }), { rootMargin: "-20% 0px -70% 0px" });
    $$(".mod[id^='module-']").forEach((m) => io.observe(m));
  }
  // Lessons as cards or as rows. The choice is kept for the next visit.
  const viewSeg = $("[data-cur-view]");
  const curBody = $(".cur-body");
  if (viewSeg && curBody) {
    const KEY = "pdz:cur-view";
    const r = radios(viewSeg, (b) => {
      curBody.dataset.view = b.dataset.view;
      try { localStorage.setItem(KEY, b.dataset.view); } catch {}
    });
    let saved = null;
    try { saved = localStorage.getItem(KEY); } catch {}
    const b = r.buttons.find((x) => x.dataset.view === saved);
    if (b && b.getAttribute("aria-checked") !== "true") r.pick(b);
  }

  // ---------- toolkit: filter, search, free only, detail sheet ----------
  let openKit = null;
  if (kitGrid) {
    const DATA = JSON.parse($("#kit-data")?.textContent || "{}");
    const cards = $$("[data-kit]", kitGrid);
    const filters = $("[data-kit-filters]");
    const search = $("[data-kit-search]");
    const freeBox = $("[data-kit-free]");
    const empty = $("[data-kit-empty]");
    const shown = $("[data-kit-shown]");
    let g = "all";
    const apply = () => {
      const words = norm(search?.value).split(/\s+/).filter(Boolean);
      const fo = !!freeBox?.checked;
      let n = 0;
      cards.forEach((c) => {
        const ok = (g === "all" || c.dataset.g === g) && words.every((w) => c.dataset.q.includes(w)) && (!fo || c.hasAttribute("data-free"));
        c.parentElement.hidden = !ok;
        if (ok) n++;
      });
      empty.hidden = n > 0;
      shown.textContent = n;
    };
    const pick = (id) => {
      g = id;
      $$("[data-g]", filters).forEach((x) => x.setAttribute("aria-pressed", String(x.dataset.g === id)));
      apply();
    };
    filters?.addEventListener("click", (e) => { const b = e.target.closest("[data-g]"); if (b) pick(b.dataset.g); });
    $$("[data-kit-jobs] [data-g]").forEach((b) => b.addEventListener("click", () => { pick(b.dataset.g); $("#kit")?.scrollIntoView({ block: "start" }); }));
    search?.addEventListener("input", apply);
    freeBox?.addEventListener("change", apply);

    const sheet = $("dialog.sheet");
    let current = null;
    openKit = (slug) => {
      const d = DATA[slug];
      if (!d || !sheet) return;
      current = d;
      $("[data-kd-kind]", sheet).textContent = `${d.k} · ${d.g}`;
      $("[data-kd-title]", sheet).textContent = d.t;
      $("[data-kd-line]", sheet).textContent = d.l;
      const does = d.does?.length ? `<h3>What it does</h3><ul>${d.does.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>` : "";
      const body = d.f
        ? (d.dl ? `<a class="btn btn-glass btn-sm" href="${esc(d.dl.href)}" download>${esc(d.dl.label)}</a>` : "") +
          does +
          (d.blocks || []).map((b, i) => `<div class="code shell"><div class="code-h"><span>${esc(b.label)}</span><button type="button" class="btn btn-flat btn-xs" data-copy="${i}">Copy</button></div><pre class="panel"><code>${esc(b.code)}</code></pre>${b.note ? `<p class="code-note">${esc(b.note)}</p>` : ""}</div>`).join("") +
          (d.steps?.length ? `<h3>How to use it</h3><ol>${d.steps.map((x) => `<li>${esc(x)}</li>`).join("")}</ol>` : "")
        : does + `<div class="lock"><b>Included when you enroll</b><p>Every tool in the toolkit comes with the course: the files, the prompts and the steps to use them.</p><a class="btn btn-glass btn-sm" href="${atRoot("pricing.html")}">See pricing</a></div>`;
      $("[data-kd-body]", sheet).innerHTML = body;
      if (!sheet.open) sheet.showModal();
      $(".sheet-in", sheet).scrollTop = 0;
      history.replaceState(null, "", `#tool-${slug}`);
    };
    kitGrid.addEventListener("click", (e) => { const c = e.target.closest("[data-kit]"); if (c) openKit(c.dataset.kit); });
    sheet?.addEventListener("click", (e) => {
      if (e.target === sheet || e.target.closest("[data-close]")) return sheet.close();
      const b = e.target.closest("[data-copy]");
      if (b && current) copy(current.blocks[+b.dataset.copy].code, "Copied to clipboard");
    });
    sheet?.addEventListener("close", () => history.replaceState(null, "", location.pathname + location.search));
    const fromHash = () => { const m = /^#tool-([\w-]+)$/.exec(location.hash); if (m) openKit(m[1]); };
    fromHash();
    addEventListener("hashchange", fromHash);
  }

  // ---------- inspect mode: hover anything to read its type, colour and spacing ----------
  const insToggle = $("[data-inspect-toggle]");
  let insOn = false;
  let box, tip, chip, last, raf;
  const hex = (c) => {
    const m = /rgba?\(([^)]+)\)/.exec(c);
    if (!m) return c;
    const [r, g, b, a] = m[1].split(/[\s,/]+/).filter(Boolean).map(Number);
    const h = "#" + [r, g, b].map((x) => Math.round(x).toString(16).padStart(2, "0")).join("");
    return a !== undefined && a < 1 ? `${h} ${Math.round(a * 100)}%` : h;
  };
  const rnd = (n) => Math.round(n * 10) / 10;
  const isIns = (el) => el.closest?.(".ins-box, .ins-tip, .ins-chip");
  const show = (el) => {
    const cs = getComputedStyle(el);
    // The site is drawn at 75% on laptops (html { zoom }): rects come back in screen px, but the boxes are
    // placed inside the zoomed page, so divide by the zoom. The tooltip still reports the design sizes.
    const z = parseFloat(getComputedStyle(document.documentElement).zoom) || 1;
    const b = el.getBoundingClientRect();
    const r = { left: b.left / z, top: b.top / z, bottom: b.bottom / z, width: b.width / z, height: b.height / z };
    const vw = innerWidth / z, vh = innerHeight / z;
    const pad = [cs.paddingTop, cs.paddingRight, cs.paddingBottom, cs.paddingLeft].map((v) => Math.round(parseFloat(v)));
    Object.assign(box.style, { left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px`, borderWidth: pad.map((p) => `${p}px`).join(" ") });
    const fam = cs.fontFamily.split(",")[0].replace(/["']/g, "");
    const lh = cs.lineHeight === "normal" ? "auto" : rnd(parseFloat(cs.lineHeight));
    const ls = parseFloat(cs.letterSpacing) || 0;
    const name = el.tagName.toLowerCase() + (el.classList[0] ? `.${el.classList[0]}` : "");
    const bg = cs.backgroundColor;
    const hasBg = bg && !/rgba?\(0, 0, 0, 0\)|transparent/.test(bg);
    const radius = parseFloat(cs.borderTopLeftRadius);
    tip.innerHTML =
      `<span><b>${esc(name)}</b>  ${Math.round(r.width)} × ${Math.round(r.height)}</span>` +
      `<span>${esc(fam)} ${rnd(parseFloat(cs.fontSize))}/${lh} · ${cs.fontWeight}${ls ? ` · ${rnd(ls)}px` : ""}</span>` +
      `<span><i class="sw" style="background:${cs.color}"></i>${hex(cs.color)}${hasBg ? `   <i class="sw" style="background:${bg}"></i>${hex(bg)}` : ""}</span>` +
      (pad.some(Boolean) ? `<span>padding ${pad.join(" ")}</span>` : "") +
      (radius ? `<span>radius ${radius > 500 ? "pill" : rnd(radius)}</span>` : "");
    const tw = tip.offsetWidth;
    const th = tip.offsetHeight;
    let top = r.bottom + 8;
    if (top + th > vh - 8) top = Math.max(8, r.top - th - 8);
    const left = Math.min(Math.max(8, r.left), vw - tw - 8);
    Object.assign(tip.style, { left: `${left}px`, top: `${top}px` });
  };
  const onMove = (e) => {
    const el = e.target;
    if (!el || el === last || isIns(el) || el === document.documentElement || el === document.body) return;
    last = el;
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(() => show(el));
  };
  const onScrollIns = () => { if (last) show(last); };
  const block = (e) => { if (!e.target.closest(".inspect-sw, .ins-chip")) { e.preventDefault(); e.stopPropagation(); } };
  const setInspect = (on) => {
    insOn = on;
    if (insToggle) insToggle.checked = on;
    root.classList.toggle("inspect", on);
    if (on) {
      box = Object.assign(document.createElement("div"), { className: "ins-box" });
      tip = Object.assign(document.createElement("div"), { className: "ins-tip" });
      chip = Object.assign(document.createElement("div"), { className: "ins-chip", innerHTML: 'Inspect mode <kbd class="kbd">Esc</kbd>' });
      document.body.append(box, tip, chip);
      addEventListener("pointermove", onMove, { passive: true });
      addEventListener("scroll", onScrollIns, { passive: true });
      addEventListener("click", block, true);
      toast("Inspect mode on. Hover anything.");
    } else {
      [box, tip, chip].forEach((x) => x?.remove());
      last = null;
      removeEventListener("pointermove", onMove);
      removeEventListener("scroll", onScrollIns);
      removeEventListener("click", block, true);
    }
  };
  insToggle?.addEventListener("change", () => setInspect(insToggle.checked));

  // ---------- keyboard ----------
  addEventListener("keydown", (e) => {
    if ((e.metaKey || e.ctrlKey) && !e.altKey && e.key.toLowerCase() === "k") {
      e.preventDefault();
      if (cmdk?.open) cmdk.close(); else openCmdk();
      return;
    }
    if (typing(document.activeElement) || e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === "/" && cmdk && !document.querySelector("dialog[open]")) { e.preventDefault(); openCmdk(); }
    else if (e.shiftKey && e.key.toLowerCase() === "i" && matchMedia("(hover: hover)").matches) { e.preventDefault(); setInspect(!insOn); }
    else if (e.key === "Escape" && insOn && !document.querySelector("dialog[open]")) setInspect(false);
  });
})();

// Running reviews: copy each row once so it loops without a gap. The copies are hidden from screen readers.
// With reduced motion the rows stay still and scroll sideways instead.
(() => {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  document.querySelectorAll("[data-marquee] .track").forEach((track) => {
    [...track.children].forEach((card) => {
      const copy = card.cloneNode(true);
      copy.setAttribute("aria-hidden", "true");
      track.appendChild(copy);
    });
    track.closest("[data-marquee]").classList.add("is-running");
  });
})();

// ---------- the reader: a free lesson's written part, in full ----------
(() => {
  const dlg = document.querySelector("dialog.reader");
  if (!dlg) return;
  const q = (sel) => dlg.querySelector(sel);
  const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  const md = (s) => esc(s).replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>");
  const paras = (a) => (a || []).map((p) => `<p>${md(p)}</p>`).join("");
  const pct = (a, b) => `${((a / b) * 100).toFixed(2)}%`;
  const steps = (xs, cls) => `<ol class="${cls}">${xs.map((x) => `<li><b>${esc(x.label)}</b>${x.note ? `<span>${md(x.note)}</span>` : ""}</li>`).join("")}</ol>`;
  const figure = (f) => {
    let inner = "";
    if (f.kind === "screen" && f.shot) {
      const s = f.shot, marks = s.marks || [];
      inner = `<div class="rd-screen${s.w > s.h ? " is-wide" : ""}"><div class="rd-shot"><img src="${esc(s.src)}" alt="${esc(f.title || s.name)}" width="${s.w}" height="${s.h}" loading="lazy" decoding="async" />` +
        marks.map((m) => `<span class="rd-mark" style="left:${pct(m.x, s.w)};top:${pct(m.y, s.h)};width:${pct(m.w, s.w)};height:${pct(m.h, s.h)}"><i>${esc(m.tag)}</i></span>`).join("") +
        `</div><ol class="rd-notes">${marks.map((m) => `<li><i>${esc(m.tag)}</i><span><b>${esc(m.label)}</b>${esc(m.note)}</span></li>`).join("")}</ol></div>`;
    } else if (f.kind === "flow") inner = steps(f.steps || [], "rd-flow");
    else if (f.kind === "layers") inner = steps(f.layers || [], "rd-layers");
    else if (f.kind === "compare") {
      const side = (x, cls) => `<div class="${cls}"><p class="rd-cl">${esc(x.label)}</p><ul>${(x.points || []).map((p) => `<li>${md(p)}</li>`).join("")}</ul></div>`;
      inner = `<div class="rd-compare">${side(f.left, "rd-l")}${side(f.right, "rd-r")}</div>`;
    }
    const cap = (f.title ? `<b>${esc(f.title)}</b>` : "") + (f.caption ? `<span>${esc(f.caption)}</span>` : "");
    return `<figure class="rd-fig is-${esc(f.kind)}">${inner}${cap ? `<figcaption>${cap}</figcaption>` : ""}</figure>`;
  };
  const table = (t) => `<div class="rd-table"><table><thead><tr>${t.head.map((h) => `<th scope="col">${esc(h)}</th>`).join("")}</tr></thead><tbody>${t.rows.map((r) => `<tr>${r.map((c) => `<td>${md(c)}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;
  let data = null;
  const load = () => (data ||= fetch(SITE_ROOT + "assets/read.json").then((r) => r.json()).catch(() => (data = null)));
  const show = async (id) => {
    q("[data-rd-meta]").textContent = `Lesson ${id}`;
    q("[data-rd-title]").textContent = "";
    q("[data-rd-body]").innerHTML = '<p class="rd-wait">Loading the lesson…</p>';
    q("[data-rd-end]").innerHTML = "";
    if (!dlg.open) dlg.showModal();
    const all = await load();
    const l = all?.[id];
    if (!l) { q("[data-rd-body]").innerHTML = '<p class="rd-wait">This lesson could not load. Check your connection and try again.</p>'; return; }
    const ids = Object.keys(all), next = ids[ids.indexOf(id) + 1];
    q("[data-rd-meta]").textContent = `Lesson ${id} · ${l.m}${l.d ? ` · ${l.d} video` : ""}`;
    q("[data-rd-title]").textContent = l.t;
    q("[data-rd-body]").innerHTML = `<div class="rd-intro">${paras(l.intro)}</div>` +
      l.sections.map((s) => `<section><h3>${esc(s.heading)}</h3>${paras(s.paras)}${s.figure ? figure(s.figure) : ""}${s.table ? table(s.table) : ""}${paras(s.after)}</section>`).join("");
    q("[data-rd-end]").innerHTML = `<p class="lm"><b>You make</b> ${esc(l.makes)}</p><div class="rd-acts">` +
      (l.v ? `<button type="button" class="btn btn-glass btn-sm" data-lesson="${esc(id)}">Watch the video${l.d ? `, ${esc(l.d)}` : ""}</button>` : "") +
      (next ? `<button type="button" class="btn btn-flat btn-sm" data-read="${esc(next)}">Next free lesson: ${esc(next)} ${esc(all[next].t)}</button>` : "") + `</div>`;
    q(".rd-in").scrollTop = 0;
  };
  document.addEventListener("click", (e) => {
    const b = e.target.closest("[data-read]");
    if (!b) return;
    e.preventDefault();
    show(b.dataset.read);
  });
  dlg.addEventListener("click", (e) => { if (e.target === dlg || e.target.closest("[data-close]")) dlg.close(); });
  // Opening the reader once warms the file for the next one.
  document.querySelectorAll("[data-read]").forEach((b) => b.addEventListener("pointerenter", load, { once: true }));
})();

// ---------- jobs: India, abroad or all ----------
(() => {
  const bar = document.querySelector("[data-job-filters]");
  if (!bar) return;
  const cards = [...document.querySelectorAll("[data-jobs] .jcard")];
  bar.addEventListener("click", (e) => {
    const b = e.target.closest("[data-region]");
    if (!b) return;
    bar.querySelectorAll("[data-region]").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
    cards.forEach((c) => (c.hidden = b.dataset.region !== "all" && c.dataset.region !== b.dataset.region));
  });
})();

// ---------- jobs page: today's top 10, live from the job boards ----------
// /api/jobs answers from the edge (refreshed every 6 hours). If it can't, the saved list in assets/jobs-today.json
// shows instead, labelled with its date. Cards are built with textContent only, and a link is kept only if it is https.
(() => {
  const list = document.querySelector("[data-jobs-today]");
  if (!list) return;
  const dateEl = document.querySelector("[data-jobs-date]");
  const updEl = document.querySelector("[data-jobs-upd]");
  const noteEl = document.querySelector("[data-jobs-note]");
  const sprite = (document.querySelector('use[href*="icons.svg"]')?.getAttribute("href") || atRoot("assets/icons.svg")).split("#")[0];
  const NS = "http://www.w3.org/2000/svg";

  const good = (d) => d && Array.isArray(d.jobs) && d.jobs.length > 0 && !Number.isNaN(Date.parse(d.generated_at));
  const load = async (url, ms) => {
    const ctl = new AbortController();
    const t = setTimeout(() => ctl.abort(), ms);
    try {
      const r = await fetch(url, { signal: ctl.signal, headers: { accept: "application/json" } });
      if (!r.ok) throw new Error(String(r.status));
      const d = await r.json();
      if (!good(d)) throw new Error("empty");
      return d;
    } finally { clearTimeout(t); }
  };
  const https = (u) => { try { const x = new URL(u); return x.protocol === "https:" ? x.href : null; } catch { return null; } };
  const el = (tag, cls, text) => {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  };
  const icon = (id) => {
    const s = document.createElementNS(NS, "svg");
    s.setAttribute("class", "ico-l");
    s.setAttribute("aria-hidden", "true");
    s.setAttribute("focusable", "false");
    const u = document.createElementNS(NS, "use");
    u.setAttribute("href", `${sprite}#${id}`);
    s.append(u);
    return s;
  };
  const fact = (id, text, cls) => { const li = el("li", cls); li.append(icon(id), el("span", null, text)); return li; };
  const posted = (iso) => {
    const days = Math.floor((Date.now() - Date.parse(iso)) / 864e5);
    return days <= 0 ? "Posted today" : days === 1 ? "Posted yesterday" : days < 14 ? `Posted ${days} days ago` : `Posted ${Math.round(days / 7)} weeks ago`;
  };
  const longDate = (d) => d.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric" });

  const card = (j, i) => {
    const li = el("li", "jt-card");
    const top = el("div", "jt-top");
    top.append(el("span", "jt-rank", String(i + 1).padStart(2, "0")));
    if (typeof j.logo === "string" && /^assets\/jobs\/[a-z0-9.-]+\.png$/.test(j.logo)) {
      const img = el("img", "jt-logo");
      Object.assign(img, { src: atRoot(j.logo), alt: "", width: 44, height: 44, loading: "lazy", decoding: "async" });
      top.append(img);
    } else {
      const m = el("span", "jt-mono", String(j.company || "?").trim().charAt(0).toUpperCase());
      m.setAttribute("aria-hidden", "true");
      top.append(m);
    }
    const co = el("p", "jt-co");
    co.append(el("b", null, j.company), el("span", null, posted(j.posted_at)));
    top.append(co);
    if (j.new_today) top.append(el("span", "jt-new", "New today"));
    const h = el("h3", "jt-t", j.title);
    const facts = el("ul", "jt-facts");
    const where = [j.location, j.workplace && !String(j.location).toLowerCase().includes(j.workplace.toLowerCase()) ? j.workplace : ""].filter(Boolean).join(" · ");
    if (where) facts.append(fact("u-pin", where));
    facts.append(j.salary ? fact("u-cash", j.salary, "jt-pay") : fact("u-cash", "Salary not posted", "jt-nopay"));
    li.append(top, h, facts);
    if (j.summary) li.append(el("p", "jt-s", j.summary));
    const href = https(j.url) || https(j.apply_url);
    if (href) {
      const a = el("a", "jt-go");
      Object.assign(a, { href, target: "_blank", rel: "noopener noreferrer" });
      a.append(el("span", null, "View the job and apply"), el("span", "sr-only", ` (${j.company}, opens in a new tab)`), icon("u-ext"));
      li.append(a);
    }
    return li;
  };

  const show = (d, live) => {
    list.replaceChildren(...d.jobs.slice(0, 10).map(card));
    list.setAttribute("aria-busy", "false");
    const g = new Date(d.generated_at);
    if (dateEl) { dateEl.textContent = longDate(g); dateEl.setAttribute("datetime", d.generated_at.slice(0, 10)); }
    if (updEl) updEl.textContent = live
      ? `Updated ${g.toISOString().slice(11, 16)} UTC from the companies’ own job boards`
      : `Saved list from ${longDate(g)}. The live list will be back soon.`;
  };
  (async () => {
    try { show(await load("/api/jobs", 8000), true); return; } catch {}
    try { show(await load(atRoot("assets/jobs-today.json"), 8000), false); return; } catch {}
    list.replaceChildren();
    list.setAttribute("aria-busy", "false");
    if (noteEl) noteEl.textContent = "Today’s list couldn’t load. The hand-picked posts below are a good place to start.";
  })();
})();

// ---------- a lesson's own page: chapters, the check, and lessons marked done ----------
(() => {
  const page = document.querySelector("[data-lesson-page]");
  if (!page) return;
  const KEY = "pdz:done";
  const video = page.querySelector("[data-lp-video]");

  // The lesson list on the left scrolls itself (not the page) so this lesson sits in view.
  const side = page.querySelector(".lp-side"), here = side?.querySelector('a[aria-current="page"]');
  if (side && here && side.scrollHeight > side.clientHeight) {
    const top = here.getBoundingClientRect().top - side.getBoundingClientRect().top + side.scrollTop;
    side.scrollTop = Math.max(0, top - side.clientHeight / 3);
  }

  // Chapters: a chip jumps the video to its point; the chip for the part playing now stays dark.
  const chips = [...page.querySelectorAll("[data-seek]")];
  chips.forEach((b) => b.addEventListener("click", () => {
    if (!video) return;
    video.currentTime = Number(b.dataset.seek);
    video.play().catch(() => {});
  }));
  if (video && chips.length) {
    video.addEventListener("timeupdate", () => {
      const t = video.currentTime;
      let on = chips[0];
      chips.forEach((b) => { if (Number(b.dataset.seek) <= t + 0.25) on = b; });
      chips.forEach((b) => b.setAttribute("aria-current", String(b === on)));
    });
  }

  // The check: pick an answer, see whether it was right and why. One try per question.
  page.querySelectorAll("[data-ck]").forEach((q) => {
    q.addEventListener("click", (e) => {
      const o = e.target.closest(".ck-o");
      if (!o || q.classList.contains("is-done")) return;
      q.classList.add("is-done");
      const right = o.dataset.ok === "1";
      o.classList.add(right ? "is-right" : "is-wrong");
      q.querySelectorAll('.ck-o[data-ok="1"]').forEach((x) => x.classList.add("is-right"));
      q.querySelectorAll(".ck-o").forEach((x) => x.setAttribute("aria-disabled", "true"));
      const why = q.querySelector(".ck-why");
      why.querySelector("[data-ck-res]").textContent = right ? "Right." : "Not quite.";
      why.hidden = false;
    });
  });

  // Done: kept in this browser only, until accounts exist. Ticks show in the lesson list on the left.
  const read = () => { try { return new Set(JSON.parse(localStorage.getItem(KEY) || "[]")); } catch { return new Set(); } };
  const paint = () => {
    const done = read();
    page.querySelectorAll("[data-lid]").forEach((a) => a.classList.toggle("is-done", done.has(a.dataset.lid)));
    page.querySelectorAll("[data-done-count]").forEach((n) => (n.textContent = String(done.size)));
    page.querySelectorAll("[data-done]").forEach((b) => {
      const on = done.has(b.dataset.done);
      b.setAttribute("aria-pressed", String(on));
      b.querySelector("span").textContent = on ? "Done" : "Mark as done";
    });
  };
  page.addEventListener("click", (e) => {
    const b = e.target.closest("[data-done]");
    if (!b) return;
    const done = read();
    done.has(b.dataset.done) ? done.delete(b.dataset.done) : done.add(b.dataset.done);
    try { localStorage.setItem(KEY, JSON.stringify([...done])); } catch {}
    paint();
  });
  paint();

  // Watch, Read, Check: the tab for the part on screen stays selected.
  const beats = [...page.querySelectorAll(".lp-beats a")];
  if (beats.length && "IntersectionObserver" in window) {
    const parts = beats.map((a) => document.querySelector(a.getAttribute("href"))).filter(Boolean);
    const io = new IntersectionObserver((es) => {
      es.forEach((en) => {
        if (!en.isIntersecting) return;
        beats.forEach((a) => a.setAttribute("aria-current", String(a.getAttribute("href") === `#${en.target.id}`)));
      });
    }, { rootMargin: "-30% 0px -60% 0px" });
    parts.forEach((p) => io.observe(p));
  }
})();
