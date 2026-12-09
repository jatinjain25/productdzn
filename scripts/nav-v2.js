#!/usr/bin/env node
/*
  Pages v2 (2026-12-09): Jobs and Pricing have pages of their own. This rewrites, on every page:

    - the top nav and the menu, from one template: Course, Jobs, Toolkit, UI library, Pricing
      (the menu adds Free lessons and Sign in). The page you're on gets aria-current; a lesson or a phase page
      counts as Course.
    - the links that pointed at the old sections: index.html#price -> pricing.html, course.html#jobs -> jobs.html,
      index.html#faq-can-i-get-a-refund -> pricing.html#faq-can-i-get-a-refund (the course's JSON-LD offers too).
    - the links into the course, which is in pages now: course.html#module-N, #phase-N and #lesson-X-Y go to the
      phase's own page (phase-P.html#module-N, phase-N.html, phase-P.html#lesson-X-Y).
    - on lesson pages, data-ph (the phase colour) on the page and on each module in the list on the left.

  Safe to run again: a page already done comes out the same. Run it after the page generator rebuilds the pages,
  then node scripts/bump-v.js.
*/
"use strict";
const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "..");
const read = (f) => fs.readFileSync(path.join(ROOT, f), "utf8");

const NAV = [
  ["course.html", "Course", "course"],
  ["jobs.html", "Jobs", "jobs"],
  ["toolkit.html", "Toolkit", "toolkit"],
  ["ui-library.html", "UI library", "ui"],
  ["pricing.html", "Pricing", "pricing"],
];
const CURRENT = { "course.html": "course", "jobs.html": "jobs", "toolkit.html": "toolkit", "ui-library.html": "ui", "pricing.html": "pricing" };
for (let n = 1; n <= 6; n++) CURRENT[`phase-${n}.html`] = "course"; // the six phase pages are part of the course

// phase of each module, from the course page's own "Phase 1 of 6 · Modules 1–2" lines
const phaseOf = {};
for (const m of read("course.html").matchAll(/<section class="phase" id="phase-(\d+)"[\s\S]*?<p class="phase-k">Phase \d+ of \d+ · Modules (\d+)–(\d+)<\/p>/g))
  for (let n = +m[2]; n <= +m[3]; n++) phaseOf[n] = +m[1];
if (Object.keys(phaseOf).length !== 18) throw new Error(`expected 18 modules in course.html, found ${Object.keys(phaseOf).length}`);

const top = fs.readdirSync(ROOT).filter((f) => f.endsWith(".html") && f !== "curriculum.html"); // curriculum.html only redirects
const lessons = fs.readdirSync(path.join(ROOT, "lessons")).filter((f) => f.endsWith(".html")).map((f) => `lessons/${f}`);

function once(s, re, to, file, what) {
  const n = (s.match(new RegExp(re.source, re.flags.includes("g") ? re.flags : re.flags + "g")) || []).length;
  if (n !== 1) throw new Error(`${file}: expected one ${what}, found ${n}`);
  return s.replace(re, to);
}

let changed = 0;
for (const file of [...top, ...lessons]) {
  const isLesson = file.startsWith("lessons/");
  const pre = isLesson ? "../" : "";
  const here = isLesson ? "course" : CURRENT[file];
  const link = ([href, label, key]) => `<a href="${pre}${href}"${key === here ? ' aria-current="page"' : ""}>${label}</a>`;
  const primary = `<nav class="nav-links" aria-label="Primary">${NAV.map(link).join("")}</nav>`;
  const menu = `<nav class="wrap" aria-label="Menu">${NAV.map(link).join("")}<a href="${pre}course.html#free">Free lessons</a><a href="#signin">Sign in</a></nav>`;

  const before = read(file);
  let s = before;
  s = once(s, /<nav class="nav-links" aria-label="Primary">[\s\S]*?<\/nav>/, primary, file, "primary nav");
  s = once(s, /<nav class="wrap" aria-label="Menu">[\s\S]*?<\/nav>/, menu, file, "menu");
  s = s.replace(/index\.html#price(?=["'])/g, "pricing.html")
    .replace(/course\.html#jobs(?=["'])/g, "jobs.html")
    .replace(/index\.html#faq-can-i-get-a-refund(?=["'])/g, "pricing.html#faq-can-i-get-a-refund")
    // the course is in pages now: a module, a phase or a lesson lives on its phase's page
    .replace(/course\.html#module-(\d+)(?=["'])/g, (_, n) => `phase-${phaseOf[n]}.html#module-${n}`)
    .replace(/course\.html#phase-(\d)(?=["'])/g, (_, n) => `phase-${n}.html`)
    .replace(/course\.html#lesson-(\d+)-(\d+)(?=["'])/g, (_, m, l) => `phase-${phaseOf[m]}.html#lesson-${m}-${l}`);

  if (isLesson) {
    const mod = +(/^lessons\/(\d+)-/.exec(file) || [])[1];
    if (!phaseOf[mod]) throw new Error(`${file}: no phase for module ${mod}`);
    s = once(s, /<main id="main" class="lp"(?: data-ph="\d+")? data-lesson-page>/, `<main id="main" class="lp" data-ph="${phaseOf[mod]}" data-lesson-page>`, file, "lesson main");
    let k = 0;
    s = s.replace(/<details class="lp-mod"(?: data-ph="\d+")?( open)?>/g, (_, open) => `<details class="lp-mod" data-ph="${phaseOf[++k]}"${open || ""}>`);
    if (k !== 18) throw new Error(`${file}: expected 18 modules in the list, found ${k}`);
  }

  // what must hold afterwards
  if (/index\.html#price["']|course\.html#jobs["']/.test(s)) throw new Error(`${file}: an old link is left`);
  const p = s.match(/<nav class="nav-links" aria-label="Primary">([\s\S]*?)<\/nav>/)[1].match(/<a /g).length;
  const m = s.match(/<nav class="wrap" aria-label="Menu">([\s\S]*?)<\/nav>/)[1].match(/<a /g).length;
  if (p !== 5 || m !== 7) throw new Error(`${file}: nav has ${p} links and menu ${m}`);

  if (s !== before) { fs.writeFileSync(path.join(ROOT, file), s); changed++; }
}
console.error(`nav-v2: ${changed} of ${top.length + lessons.length} pages changed`);
