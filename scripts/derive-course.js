#!/usr/bin/env node
/*
  Builds three blocks from the course itself, so they never drift from it:

    index.html   <!-- derived:home-phases -->       the six phase cards on the home page
    course.html  <!-- derived:course-tree -->       the curriculum tree on the left of the course page
    course.html  <!-- derived:course-structure -->  the "Curriculum structure" grid of module tiles

  It reads the modules and lessons from assets/search.json, and each phase's title and module range
  ("Phase 1 of 6 · Modules 1–2") from course.html. The two lines of copy that live nowhere else, a short
  line per phase for the home page and what each module covers, are in COPY below.

  Run it after the course changes:  node scripts/derive-course.js
  Then:                             node scripts/bump-v.js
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

/* ---------- the three blocks ---------- */
const homePhases = phases.map((p) => `
        <li class="pcard" data-ph="${p.n}">
          <div class="pc-cover" aria-hidden="true"><span class="pc-k">Phase ${pad(p.n)}</span>${icon(`ph-${p.n}`)}</div>
          <h3>${esc(p.title)}</h3>
          <p class="pc-sum">${esc(COPY.phases[p.n])}</p>
          <ul class="pc-mods">${p.mods.map((m) => `<li><b>${esc(m.t)}</b><span>${esc(COPY.covers[m.n])}</span></li>`).join("")}</ul>
          <p class="pc-meta"><b>${p.mods.length}</b> modules · <b>${p.lessons}</b> lessons · <b>${p.free}</b> free</p>
          <a class="pc-open" href="course.html#phase-${p.n}">Open phase<span class="sr-only"> ${p.n}, ${esc(p.title)}</span>${ARROW}</a>
        </li>`).join("") + "\n        ";

const courseTree = phases.map((p) => `
            <li data-ph="${p.n}"><details open>
              <summary><span class="ct-dot" aria-hidden="true"></span><span class="ct-t"><small>Phase ${p.n}</small><b>${esc(p.title)}</b></span>${CHEV}</summary>
              <ol class="ct-mods">${p.mods.map((m) => `<li data-mod="${m.n}"><a href="#module-${m.n}"><span class="ct-n">${pad(m.n)}</span><span>${esc(m.t)}</span><span class="ct-c">${m.lessons}<span class="sr-only"> lessons</span></span></a></li>`).join("")}</ol>
            </details></li>`).join("") + "\n          ";

const courseStructure = phases.map((p) => `
            <div class="cs-ph" data-ph="${p.n}">
              <h3 class="cs-pl"><span>Phase ${p.n}</span>${esc(p.title)}</h3>
              <ol class="cs-tiles">${p.mods.map((m) => `
                <li><a class="cs-tile" href="#module-${m.n}" data-mod="${m.n}"><span class="cs-i">${icon(`mo-${m.n}`)}</span><span class="cs-t"><b>${pad(m.n)}</b>${esc(m.t)}</span><span class="cs-m">${esc(m.s.split(" · ").slice(0, 2).join(" · "))}</span>${ARROW}</a></li>`).join("")}
              </ol>
            </div>`).join("") + "\n            ";

/* ---------- write them between their markers ---------- */
function put(html, name, body, file) {
  const open = `<!-- derived:${name} -->`, close = `<!-- /derived:${name} -->`;
  const a = html.split(open).length - 1, b = html.split(close).length - 1;
  if (a !== 1 || b !== 1) throw new Error(`${file}: expected one ${open} and one ${close}, found ${a} and ${b}`);
  const i = html.indexOf(open) + open.length, j = html.indexOf(close);
  return html.slice(0, i) + body + html.slice(j);
}
let index = read("index.html");
index = put(index, "home-phases", homePhases, "index.html");
write("index.html", index);

let cpage = course;
cpage = put(cpage, "course-tree", courseTree, "course.html");
cpage = put(cpage, "course-structure", courseStructure, "course.html");
write("course.html", cpage);

const lessons = modules.reduce((a, m) => a + m.lessons, 0), free = modules.reduce((a, m) => a + m.free, 0);
console.error(`derived: ${phases.length} phases, ${modules.length} modules, ${lessons} lessons, ${free} free`);
