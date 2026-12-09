#!/usr/bin/env node
// Writes the saved list the jobs page falls back to when /api/jobs can't answer (and that local previews show):
//   node scripts/jobs.js > assets/jobs-today.json
// What it fetched and kept goes to stderr.
"use strict";
const { getTopJobs } = require("../api/_lib/jobs.js");

getTopJobs({ log: (m) => console.error(m) }).then((d) => {
  if (!d.jobs.length) { console.error("no jobs found; not writing an empty list"); process.exit(1); }
  process.stdout.write(JSON.stringify(d, null, 2) + "\n");
}, (e) => { console.error(e); process.exit(1); });
