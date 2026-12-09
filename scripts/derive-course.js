#!/usr/bin/env node
/*
  Builds the course's pages from the course itself, so they never drift from it:

    index.html     <!-- derived:home-phases -->    the six coloured course cards on the home page
    course.html    <!-- derived:course-tree -->    the curriculum on the left (Phase 1 open)
    course.html    <!-- derived:course-phases -->  the same six cards on the course page
    course.html    <!-- derived:free-lessons -->   the free lessons, by phase
    phase-1.html … phase-6.html                    one page per phase, written in full: its modules and lessons
                                                   (from the curriculum in course.html's <template>), the
                                                   curriculum on the left with that phase open, and links on
                                                   to the phases before and after

  It reads the modules and lessons from assets/search.json, and each phase's title and module range
  ("Phase 1 of 6 · Modules 1–2") from course.html. The two lines of copy that live nowhere else, a short
  line per phase for the home page and what each module covers, are in COPY below.

  Run it after the course changes:  node scripts/derive-course.js
  Then:                             node scripts/nav-v2.js && node scripts/bump-v.js
*/
"use strict";
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const ROOT = path.join(__dirname, "..");
const read = (f) => fs.readFileSync(path.join(ROOT, f), "utf8");
const write = (f, s) => fs.writeFileSync(path.join(ROOT, f), s);
const v = (f) => crypto.createHash("sha1").update(fs.readFileSync(path.join(ROOT, f))).digest("hex").slice(0, 8);

const COPY = {
  phases: {
    1: "UX and Figma from the start.",
    2: "How AI products behave, and the patterns they follow.",
    3: "Product thinking and research, so you know what to design.",
    4: "A complete AI workflow, the piece hiring teams ask to see.",
    5: "Build it in code with AI tools and a real model, then test it.",
    6: "A capstone, your portfolio, your pitch and the job search.",
  },
  covers: {
    1: "UX laws, flows, wireframes, testing",
    2: "Hierarchy, components, prototypes",
    3: "Models, training, limits and cost",
    4: "Prompts, context, agents, automation",
    5: "Chat, copilots, canvases, agents",
    6: "Systems, KPI trees, strategy",
    7: "Interviews, jobs to be done, journey maps",
    8: "Hypotheses, risks, the brief",
    9: "Values, data, privacy",
    10: "Input, waiting, output, conversation",
    11: "Progress, undo, generative UI",
    12: "Sources, errors, recovery",
    13: "Figma to code, a real model, deploy",
    14: "States, tokens, accessibility, motion",
    15: "A/B tests, evals, product metrics",
    16: "One product, redesigned and tested",
    17: "Case studies, pitch, portfolio",
    18: "Job posts, applications, interviews",
  },
};

const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const pad = (n) => String(n).padStart(2, "0");
const ARROW = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8h10M9 4l4 4-4 4" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const CHEV = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M6 4l4 4-4 4" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';

/* ---------- read the course ---------- */
const search = JSON.parse(read("assets/search.json"));
const course = read("course.html");
const ICONS = `assets/icons.svg?v=${v("assets/icons.svg")}`;
const icon = (id) => `<svg class="ico-l" aria-hidden="true" focusable="false"><use href="${ICONS}#${id}"/></svg>`;

const phases = [];
const reHead = /<section class="phase" id="phase-(\d+)" data-ph="\d+"[^>]*>\s*<header class="phase-head">[\s\S]*?<h2 id="phase-\d+-h">([^<]+)<\/h2>\s*<p class="phase-k">Phase \d+ of \d+ · Modules (\d+)–(\d+)<\/p>/g;
for (let m; (m = reHead.exec(course)); ) phases.push({ n: +m[1], title: m[2], from: +m[3], to: +m[4] });
if (phases.length !== 6) throw new Error(`expected 6 phases in course.html, found ${phases.length}`);

const modules = search.modules.map((mod) => {
  const lessons = search.lessons.filter((l) => l.m === mod.t);
  if (!lessons.length) throw new Error(`no lessons for module ${mod.n} ${mod.t}`);
  const ph = phases.find((p) => mod.n >= p.from && mod.n <= p.to);
  if (!ph) throw new Error(`module ${mod.n} is in no phase`);
  if (!COPY.covers[mod.n]) throw new Error(`no "covers" line for module ${mod.n} in COPY`);
  return { ...mod, ph: ph.n, lessons: lessons.length, free: lessons.filter((l) => l.f).length };
});
for (const p of phases) {
  p.mods = modules.filter((m) => m.ph === p.n);
  p.lessons = p.mods.reduce((a, m) => a + m.lessons, 0);
  p.free = p.mods.reduce((a, m) => a + m.free, 0);
  if (!COPY.phases[p.n]) throw new Error(`no home line for phase ${p.n} in COPY`);
}

/* ---------- the course, split by phase ---------- */
const src = course.match(/<!-- gen:n-curriculum -->([\s\S]*?)<!-- \/gen:n-curriculum -->/);
if (!src) throw new Error("course.html: no gen:n-curriculum region");
const starts = [...src[1].matchAll(/<section class="phase" id="phase-(\d+)"/g)];
if (starts.length !== 6) throw new Error(`expected 6 phase sections in the curriculum, found ${starts.length}`);
let nMods = 0, nRows = 0;
for (const [k, m] of starts.entries()) {
  const p = phases.find((x) => x.n === +m[1]);
  const slice = src[1].slice(m.index, k + 1 < starts.length ? starts[k + 1].index : undefined).trim();
  const head = slice.match(/<header class="phase-head">([\s\S]*?)<\/header>/);
  if (!head) throw new Error(`phase ${p.n}: no phase-head`);
  p.sum = (head[1].match(/<p class="phase-sum">([\s\S]*?)<\/p>/) || [])[1] || "";
  p.mile = (head[1].match(/<p class="phase-mile">([\s\S]*?)<\/p>/) || [])[1] || "";
  p.body = slice.replace(head[0], "")
    .replace(/aria-labelledby="phase-\d+-h"/, `aria-labelledby="ph-${p.n}-h"`)
    .replace(/<h3 class="mt"([^>]*)>([\s\S]*?)<\/h3>/g, '<h2 class="mt"$1>$2</h2>');
  nMods += (p.body.match(/<section class="mod"/g) || []).length;
  nRows += (p.body.match(/<li class="lrow"/g) || []).length;
}
if (nMods !== 18 || nRows !== search.lessons.length) throw new Error(`phase pages would hold ${nMods} modules and ${nRows} lessons, expected 18 and ${search.lessons.length}`);
const page = (n) => `phase-${n}.html`;
const text = (h) => h.replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();

/* ---------- the blocks ---------- */
// the six colour cards, on the home page and the course page
const cards = phases.map((p) => `
        <li class="cc" data-cc="${p.n}"><a href="${page(p.n)}">
          <span class="cc-top">${icon(`ph-${p.n}`)}<span class="cc-go">${ARROW}</span></span>
          <span class="cc-k">Phase ${pad(p.n)}</span>
          <h3>${esc(p.title)}</h3>
          <p class="cc-s">${esc(COPY.phases[p.n])}</p>
          <ul class="cc-m">${p.mods.map((m) => `<li>${esc(m.t)}</li>`).join("")}</ul>
          <span class="cc-f">${p.lessons} lessons · ${p.free} free</span>
        </a></li>`).join("") + "\n        ";

// the curriculum on the left: one link per phase, and the open phase's modules under it
const tree = (open, here) => phases.map((p) => {
  const mods = p.n !== open ? "" : `
              <ol class="ct-mods">${p.mods.map((m) => `<li data-mod="${m.n}"><a href="${here === p.n ? "" : page(p.n)}#module-${m.n}"><span class="ct-n">${pad(m.n)}</span><span>${esc(m.t)}</span><span class="ct-c">${m.lessons}<span class="sr-only"> lessons</span></span></a></li>`).join("")}</ol>`;
  return `
            <li data-ph="${p.n}" data-cc="${p.n}"${p.n === open ? ' class="is-open"' : ""}>
              <a class="ct-ph" href="${page(p.n)}"${here === p.n ? ' aria-current="page"' : ""}><span class="ct-dot" aria-hidden="true"></span><span class="ct-t"><small>Phase ${p.n}</small><b>${esc(p.title)}</b></span></a>${mods}
            </li>`;
}).join("") + "\n          ";

// the free lessons, by phase
const freeList = phases.map((p) => {
  const ls = search.lessons.filter((l) => l.f && p.mods.some((m) => m.t === l.m));
  if (!ls.length) return "";
  return `
              <div class="fl-g" data-cc="${p.n}">
                <h3 class="fl-h"><span class="fl-dot" aria-hidden="true"></span><a href="${page(p.n)}">Phase ${p.n} · ${esc(p.title)}</a><span>${ls.length} free</span></h3>
                <ol class="fl-l">${ls.map((l) => `<li><a href="${esc(l.u)}"><span class="fl-n">${esc(l.id)}</span><span class="fl-t">${esc(l.t)}</span><span class="fl-d">${esc(l.d)}</span></a></li>`).join("")}</ol>
              </div>`;
}).join("") + "\n            ";

/* ---------- write them between their markers ---------- */
function put(html, name, body, file) {
  const open = `<!-- derived:${name} -->`, close = `<!-- /derived:${name} -->`;
  const a = html.split(open).length - 1, b = html.split(close).length - 1;
  if (a !== 1 || b !== 1) throw new Error(`${file}: expected one ${open} and one ${close}, found ${a} and ${b}`);
  const i = html.indexOf(open) + open.length, j = html.indexOf(close);
  return html.slice(0, i) + body + html.slice(j);
}
let index = read("index.html");
index = put(index, "home-phases", cards, "index.html");
write("index.html", index);

let cpage = course;
cpage = put(cpage, "course-tree", tree(1, "course"), "course.html");
cpage = put(cpage, "course-phases", cards, "course.html");
cpage = put(cpage, "free-lessons", freeList, "course.html");
write("course.html", cpage);

/* ---------- the six phase pages, written in full ---------- */
const noGen = (h) => h.replace(/[ \t]*<!-- gen:([a-z0-9-]+) -->[\s\S]*?<!-- \/gen:\1 -->\n?/g, "");
const headSrc = cpage.slice(0, cpage.indexOf("</head>"));
const topSrc = cpage.slice(cpage.indexOf("</head>"), cpage.indexOf("<main"));
const endSrc = noGen(cpage.slice(cpage.indexOf("</main>")));
const SITE = "https://productdzn.com/";
for (const p of phases) {
  const prev = phases.find((x) => x.n === p.n - 1), next = phases.find((x) => x.n === p.n + 1);
  const title = `Phase ${p.n}: ${p.title} · AI Product Design | productdzn`;
  const desc = `${text(p.sum)} ${p.mods.length} modules, ${p.lessons} lessons, ${p.free} free.`;
  const crumbs = JSON.stringify({ "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [
    { "@type": "ListItem", position: 1, name: "Home", item: SITE },
    { "@type": "ListItem", position: 2, name: "The course", item: `${SITE}course.html` },
    { "@type": "ListItem", position: 3, name: `Phase ${p.n}: ${p.title}`, item: `${SITE}${page(p.n)}` }] });
  const head = noGen(headSrc)
    .replace(/<title>[^<]*<\/title>/, `<title>${esc(title)}</title>`)
    .replace(/(<meta name="description" content=")[^"]*/, `$1${esc(desc)}`)
    .replace(/(<link rel="canonical" href=")[^"]*/, `$1${SITE}${page(p.n)}`)
    .replace(/(<meta property="og:title" content=")[^"]*/, `$1${esc(title)}`)
    .replace(/(<meta property="og:description" content=")[^"]*/, `$1${esc(desc)}`)
    .replace(/(<meta property="og:url" content=")[^"]*/, `$1${SITE}${page(p.n)}`)
    .replace(/\s*$/, `\n  <script type="application/ld+json">${crumbs}</script>\n`);
  const pills = phases.map((x) => `<a href="${page(x.n)}" data-cc="${x.n}"${x.n === p.n ? ' aria-current="page"' : ""}>${x.n}</a>`).join("");
  const pn = `
          <nav class="ph-pn" aria-label="Phases before and after">
            ${prev ? `<a class="ph-prev" href="${page(prev.n)}" data-cc="${prev.n}"><small>← Phase ${prev.n}</small><b>${esc(prev.title)}</b></a>` : `<a class="ph-prev" href="course.html"><small>← The course</small><b>All six phases</b></a>`}
            ${next ? `<a class="ph-next" href="${page(next.n)}" data-cc="${next.n}"><small>Phase ${next.n} →</small><b>${esc(next.title)}</b></a>` : `<a class="ph-next" href="jobs.html"><small>Next →</small><b>Today’s product design jobs</b></a>`}
          </nav>`;
  const main = `<main id="main">
    <section class="sec wrap-wide cur-sec ph-page" aria-labelledby="ph-${p.n}-h">
      <div class="cur">
        <aside class="cur-side" aria-label="Curriculum">
          <h2 class="side-h">Curriculum</h2>
          <ol class="ctree"><!-- derived:course-tree -->${tree(p.n, p.n)}<!-- /derived:course-tree --></ol>
        </aside>
        <div class="cur-main">
          <nav class="crumbs" aria-label="Breadcrumb"><a href="index.html">Home</a><span aria-hidden="true">/</span><a href="course.html">The course</a><span aria-hidden="true">/</span><span aria-current="page">Phase ${p.n}</span></nav>
          <header class="ph-hero" data-cc="${p.n}">
            <div class="ph-top"><span class="ph-k">Phase ${pad(p.n)} · ${p.mods.length} modules · ${p.lessons} lessons · ${p.free} free</span>${icon(`ph-${p.n}`)}</div>
            <h1 id="ph-${p.n}-h">${esc(p.title)}</h1>
            <p class="ph-sum">${p.sum}</p>
            ${p.mile ? `<p class="ph-mile">${p.mile}</p>` : ""}
          </header>
          <nav class="ph-pills" aria-label="Phases">${pills}</nav>
          <div class="fbar ph-bar">
            <span class="count" aria-live="polite"><b data-cur-count>${p.lessons}</b> lessons</span>
            <label class="switch"><input type="checkbox" role="switch" data-cur-free /><span class="sw-track" aria-hidden="true"></span><span>Free only</span></label>
          </div>
          <p class="empty" data-cur-empty hidden>No lesson in this phase matches that.</p>
          <div class="cur-body" data-view="list">
          ${p.body}
          </div>${pn}
        </div>
      </div>
    </section>
  </main>`;
  write(page(p.n), `${head}${topSrc}${main}\n\n  ${endSrc.replace(/^<\/main>\s*/, "")}`);
}

const lessons = modules.reduce((a, m) => a + m.lessons, 0), free = modules.reduce((a, m) => a + m.free, 0);
console.error(`derived: ${phases.length} phases, ${modules.length} modules, ${lessons} lessons, ${free} free; wrote ${phases.map((p) => page(p.n)).join(", ")}`);
