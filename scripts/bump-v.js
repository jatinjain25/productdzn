#!/usr/bin/env node
// Sets the ?v= on site.css, site.js and icons.svg, in every page, to the first 8 characters of each file's sha1,
// so browsers fetch a changed file at once and keep an unchanged one. Run it last, after any change to those files.
"use strict";
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const ROOT = path.join(__dirname, "..");
const v = (f) => crypto.createHash("sha1").update(fs.readFileSync(path.join(ROOT, f))).digest("hex").slice(0, 8);
const files = [
  ...fs.readdirSync(ROOT).filter((f) => f.endsWith(".html")),
  ...fs.readdirSync(path.join(ROOT, "lessons")).filter((f) => f.endsWith(".html")).map((f) => `lessons/${f}`),
];
const assets = [
  ["assets/site.css", /(assets\/site\.css)(?:\?v=[0-9a-f]*)?(?=["'])/g],
  ["assets/site.js", /(assets\/site\.js)(?:\?v=[0-9a-f]*)?(?=["'])/g],
  ["assets/icons.svg", /(assets\/icons\.svg)(?:\?v=[0-9a-f]*)?(?=[#"'])/g],
];
const hashes = assets.map(([f, re]) => [f, re, v(f)]);
let changed = 0;
for (const file of files) {
  const p = path.join(ROOT, file);
  const before = fs.readFileSync(p, "utf8");
  let s = before;
  for (const [, re, h] of hashes) s = s.replace(re, `$1?v=${h}`);
  if (s !== before) { fs.writeFileSync(p, s); changed++; }
}
console.error(`bump-v: ${hashes.map(([f, , h]) => `${path.basename(f)} ${h}`).join(", ")}; ${changed} of ${files.length} pages changed`);
