/*
  Today's top product design jobs, read live from the companies' own job boards (Greenhouse, Ashby, Lever).
  Used by api/jobs.js (the site's /api/jobs, cached at the edge for 6 hours) and by scripts/jobs.js (which writes
  assets/jobs-today.json, the saved list the jobs page falls back to).

  Only product design roles: the title must say product, UX, UI, AI, interaction or experience designer, or
  "product design". Internships, managers and directors, and brand, graphic, motion and visual roles are left out.
  The board list is fixed here; nothing in a request can change what is fetched.

  Ranking: the companies whose AI products the course takes apart come first (+40, the rest +30), then how new the
  post is (+30 in the last day, +20 in 3 days, +12 in a week, +5 in a month), +10 when the pay is posted, +5 for AI
  in the title, +5 for remote. At most 2 per company, then the top 10.
*/
"use strict";

const UA = "productdzn-jobs/1.0";
const BOARDS = [
  // [source, board token, company, domain]
  ["greenhouse", "figma", "Figma", "figma.com"],
  ["greenhouse", "anthropic", "Anthropic", "anthropic.com"],
  ["greenhouse", "stripe", "Stripe", "stripe.com"],
  ["greenhouse", "discord", "Discord", "discord.com"],
  ["greenhouse", "duolingo", "Duolingo", "duolingo.com"],
  ["greenhouse", "pinterest", "Pinterest", "pinterest.com"],
  ["greenhouse", "vercel", "Vercel", "vercel.com"],
  ["greenhouse", "airbnb", "Airbnb", "airbnb.com"],
  ["greenhouse", "razorpaysoftwareprivatelimited", "Razorpay", "razorpay.com"],
  ["ashby", "openai", "OpenAI", "openai.com"],
  ["ashby", "notion", "Notion", "notion.com"],
  ["ashby", "perplexity", "Perplexity", "perplexity.ai"],
  ["ashby", "linear", "Linear", "linear.app"],
  ["ashby", "ramp", "Ramp", "ramp.com"],
  ["ashby", "replit", "Replit", "replit.com"],
  ["ashby", "sarvam", "Sarvam AI", "sarvam.ai"],
  ["lever", "cred", "CRED", "cred.club"],
  ["lever", "meesho", "Meesho", "meesho.com"],
];
const TOP = new Set(["OpenAI", "Anthropic", "Figma", "Stripe", "Linear", "Notion", "Perplexity"]);
// Logos the site already has in assets/jobs/ (the hand-picked posts use them). Others get a monogram.
const LOGOS = new Set(["airbnb.com", "anthropic.com", "cred.club", "discord.com", "duolingo.com", "figma.com", "linear.app", "meesho.com", "notion.com", "openai.com", "perplexity.ai", "pinterest.com", "ramp.com", "razorpay.com", "replit.com", "sarvam.ai", "stripe.com", "vercel.com"]);

const KEEP = /\b(product|ux|ui|ai|interaction|experience)[\s/,&-]*designer\b|\bproduct design\b/i;
const DROP = /\b(intern|internship|apprentice|director|manager|head of|vp|brand|graphic|motion|visual|production|marketing|design engineer|engineer|researcher|recruit\w*)\b/i;
const DAY = 864e5;
const WINDOWS = [30, 60, 120]; // days back; widened until there are 10

const timeout = (ms) => (typeof AbortSignal !== "undefined" && AbortSignal.timeout ? AbortSignal.timeout(ms) : undefined);
async function getJSON(url, ms) {
  const r = await fetch(url, { headers: { "user-agent": UA, accept: "application/json" }, signal: timeout(ms) });
  if (!r.ok) throw new Error(`${r.status} ${url}`);
  return r.json();
}

/* ---------- text ---------- */
const ENT = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", rsquo: "’", lsquo: "‘", rdquo: "”", ldquo: "“", mdash: "—", ndash: "–", hellip: "…", bull: "•" };
const decode = (s) => String(s || "").replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e) => {
  if (e[0] === "#") { const n = e[1].toLowerCase() === "x" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10); return Number.isFinite(n) ? String.fromCodePoint(n) : m; }
  return ENT[e.toLowerCase()] ?? m;
});
const htmlToText = (html) => decode(decode(html)) // Greenhouse escapes its HTML once more
  .replace(/<(script|style)[\s\S]*?<\/\1>/gi, " ")
  .replace(/<\/(p|div|li|h\d|ul|ol|section)>|<br\s*\/?>/gi, "\n")
  .replace(/<[^>]+>/g, " ")
  .replace(/[ \t ]+/g, " ")
  .replace(/\n\s*/g, "\n")
  .trim();
// A short summary: the first real paragraph about this role and design (not the company's standard opening), cut
// at a sentence end near 240 characters.
function summarise(text) {
  const paras = String(text || "").split(/\n+/).map((p) => p.trim()).filter((p) => p.length >= 80 && !/^about (us|the company)\b/i.test(p));
  const role = /\b(we['’]re looking for|looking for an?\b|this role|the role|you['’]ll|as an? [^.]{0,40}designer)/i;
  const p = paras.find((x) => /design/i.test(x) && role.test(x)) || paras.find((x) => /design/i.test(x)) || paras[0] || "";
  if (p.length <= 260) return p;
  const cut = p.slice(0, 260);
  const end = Math.max(cut.lastIndexOf(". "), cut.lastIndexOf("! "), cut.lastIndexOf("? "));
  return end > 120 ? cut.slice(0, end + 1) : cut.replace(/\s+\S*$/, "") + "…";
}

/* ---------- pay ---------- */
function money(n, cur) {
  const c = (cur || "USD").toUpperCase();
  try {
    return new Intl.NumberFormat(c === "INR" ? "en-IN" : "en-US", { style: "currency", currency: c, notation: "compact", maximumFractionDigits: n >= 1e5 && c === "INR" ? 1 : 0 }).format(n);
  } catch { return `${c} ${Math.round(n).toLocaleString("en-US")}`; }
}
const range = (lo, hi, cur) => (lo && hi && hi !== lo ? `${money(lo, cur)} – ${money(hi, cur)}` : lo || hi ? money(lo || hi, cur) : null);
// "$220,000 - $268,250", "$245K – $310K", "₹25,00,000 - ₹40,00,000"… in a sentence or a pay field, as one style: "$220K – $268K".
const SYM = { $: "USD", "€": "EUR", "£": "GBP", "₹": "INR" };
const PAY = /([$€£₹])\s?(\d{1,3}(?:,\d{2,3})+|\d+(?:\.\d+)?\s?[kKmM]?)\s*(?:-|–|—|to)\s*(?:[$€£₹]|USD|EUR|GBP|INR)?\s?(\d{1,3}(?:,\d{2,3})+|\d+(?:\.\d+)?\s?[kKmM]?)/;
const num = (t) => { const x = t.replace(/[,\s]/g, ""); const m = /[kK]$/.test(x) ? 1e3 : /[mM]$/.test(x) ? 1e6 : 1; return parseFloat(x) * m; };
function payFrom(text) {
  const m = PAY.exec(String(text || ""));
  if (!m) return null;
  const lo = num(m[2]), hi = num(m[3]);
  if (!(lo >= 20000 && hi >= lo && hi <= 5e7)) return null; // a yearly salary, not an hourly rate or a funding round
  return range(lo, hi, SYM[m[1]]);
}

/* ---------- the three job boards ---------- */
const workplaceOf = (w, loc) => {
  const s = `${w || ""} ${loc || ""}`.toLowerCase();
  return /remote/.test(s) ? "Remote" : /hybrid/.test(s) ? "Hybrid" : /on-?site|onsite|in office/.test(s) ? "On-site" : null;
};
const https = (u) => { try { const x = new URL(u); return x.protocol === "https:" ? x.href : null; } catch { return null; } };

async function greenhouse([, token, company, domain]) {
  const d = await getJSON(`https://boards-api.greenhouse.io/v1/boards/${token}/jobs`, 4000);
  return (d.jobs || []).map((j) => ({
    source: "greenhouse", board: token, ext: String(j.id), company, domain, title: String(j.title || "").trim(),
    location: j.location?.name || "", workplace: workplaceOf("", j.location?.name),
    posted_at: j.first_published || j.updated_at, url: https(j.absolute_url), apply_url: https(j.absolute_url),
    salary: null, summary: "", needsDetail: true,
  }));
}
async function greenhouseDetail(job) {
  const d = await getJSON(`https://boards-api.greenhouse.io/v1/boards/${job.board}/jobs/${job.ext}?pay_transparency=true`, 2500);
  job.summary = summarise(htmlToText(d.content));
  const rs = (d.pay_input_ranges || []).filter((r) => r.min_cents || r.max_cents);
  if (rs.length) {
    const cur = rs[0].currency_type || "USD";
    const same = rs.filter((r) => (r.currency_type || "USD") === cur);
    const lo = Math.min(...same.map((r) => r.min_cents || r.max_cents)) / 100;
    const hi = Math.max(...same.map((r) => r.max_cents || r.min_cents)) / 100;
    job.salary = range(lo, hi, cur);
  }
  if (!job.salary) job.salary = payFrom(htmlToText(d.content));
}
async function ashby([, org, company, domain]) {
  const d = await getJSON(`https://api.ashbyhq.com/posting-api/job-board/${org}?includeCompensation=true`, 6000);
  return (d.jobs || []).filter((j) => j.isListed !== false).map((j) => {
    const c = j.compensation || {};
    const field = (c.scrapeableCompensationSalarySummary || c.compensationTierSummary || "").split("•")[0].trim();
    const pay = payFrom(field) || field || payFrom(j.descriptionPlain);
    const locs = [j.location, ...(j.secondaryLocations || []).map((x) => x.location)].filter(Boolean);
    return {
      source: "ashby", board: org, ext: String(j.id), company, domain, title: String(j.title || "").trim(),
      location: [...new Set(locs)].join("; "), workplace: workplaceOf(j.workplaceType === "OnSite" ? "on-site" : j.workplaceType, ""),
      posted_at: j.publishedAt, url: https(j.jobUrl), apply_url: https(j.applyUrl) || https(j.jobUrl),
      salary: pay || null, summary: summarise(j.descriptionPlain || htmlToText(j.descriptionHtml)),
    };
  });
}
async function lever([, co, company, domain]) {
  const d = await getJSON(`https://api.lever.co/v0/postings/${co}?mode=json`, 5000);
  return (Array.isArray(d) ? d : []).map((j) => {
    const s = j.salaryRange || {};
    const locs = j.categories?.allLocations?.length ? j.categories.allLocations : [j.categories?.location].filter(Boolean);
    return {
      source: "lever", board: co, ext: String(j.id), company, domain, title: String(j.text || "").trim(),
      location: locs.join("; "), workplace: workplaceOf(j.workplaceType, j.categories?.location),
      posted_at: j.createdAt ? new Date(j.createdAt).toISOString() : null, url: https(j.hostedUrl), apply_url: https(j.applyUrl) || https(j.hostedUrl),
      salary: range(s.min, s.max, s.currency) || payFrom(`${j.descriptionPlain || ""}\n${j.additionalPlain || ""}`),
      summary: summarise(j.descriptionPlain || htmlToText(j.description)),
    };
  });
}
const FETCH = { greenhouse, ashby, lever };

/* ---------- ranking ---------- */
function score(j, now) {
  const age = (now - Date.parse(j.posted_at)) / DAY;
  return (TOP.has(j.company) ? 40 : 30)
    + (age <= 1 ? 30 : age <= 3 ? 20 : age <= 7 ? 12 : age <= 30 ? 5 : 0)
    + (j.salary ? 10 : 0) + (/\bAI\b/.test(j.title) ? 5 : 0) + (j.workplace === "Remote" ? 5 : 0);
}
const byScore = (now) => (a, b) => score(b, now) - score(a, now) || Date.parse(b.posted_at) - Date.parse(a.posted_at);
function pick(list, now, n = 10, perCompany = 2) {
  const out = [], per = new Map();
  for (const j of [...list].sort(byScore(now))) {
    const k = per.get(j.company) || 0;
    if (k >= perCompany) continue;
    per.set(j.company, k + 1);
    out.push(j);
    if (out.length === n) break;
  }
  return out;
}

async function pool(items, size, fn, deadline) {
  const q = [...items];
  await Promise.all(Array.from({ length: Math.min(size, q.length) }, async () => {
    while (q.length && Date.now() < deadline) await fn(q.shift()).catch(() => {});
  }));
}

async function getTopJobs({ log = () => {}, now = Date.now() } = {}) {
  const started = Date.now();
  const settled = await Promise.allSettled(BOARDS.map((b) => FETCH[b[0]](b)));
  let all = [];
  settled.forEach((r, i) => {
    const b = BOARDS[i];
    if (r.status === "fulfilled") { all = all.concat(r.value); log(`${b[0]} ${b[1]}: ${r.value.length} open`); }
    else log(`${b[0]} ${b[1]}: failed (${r.reason && r.reason.message})`);
  });

  // product design roles only, posted at a date we can read
  let jobs = all.filter((j) => KEEP.test(j.title) && !DROP.test(j.title) && j.url && Number.isFinite(Date.parse(j.posted_at)));
  log(`${jobs.length} product design roles across ${new Set(jobs.map((j) => j.company)).size} companies`);

  // the same role posted for several places becomes one, with every place listed
  const merged = new Map();
  for (const j of jobs) {
    const k = `${j.company}|${j.title.toLowerCase()}`;
    const m = merged.get(k);
    if (!m) { merged.set(k, { ...j }); continue; }
    m.location = [...new Set(`${m.location}; ${j.location}`.split(/;\s*/).filter(Boolean))].join("; ");
    if (Date.parse(j.posted_at) > Date.parse(m.posted_at)) Object.assign(m, { posted_at: j.posted_at, url: j.url, apply_url: j.apply_url, ext: j.ext });
    m.salary = m.salary || j.salary;
  }
  jobs = [...merged.values()];

  let windowDays = WINDOWS[WINDOWS.length - 1], inWindow = jobs;
  for (const w of WINDOWS) {
    inWindow = jobs.filter((j) => now - Date.parse(j.posted_at) <= w * DAY);
    windowDays = w;
    if (new Set(inWindow.map((j) => j.company)).size >= 5 && pick(inWindow, now).length >= 10) break;
  }

  // Greenhouse's list has no pay or description: fetch those for the likely top 20 only, inside a time budget
  const likely = pick(inWindow, now, 20, 3).filter((j) => j.needsDetail);
  await pool(likely, 8, greenhouseDetail, started + 12000);
  const top = pick(inWindow, now);

  const out = top.map((j) => ({
    id: `${j.source}:${j.board}:${j.ext}`,
    company: j.company,
    domain: j.domain,
    logo: LOGOS.has(j.domain) ? `assets/jobs/${j.domain}.png` : null,
    title: j.title,
    location: j.location.split(/;\s*/).slice(0, 3).join("; ") + (j.location.split(/;\s*/).length > 3 ? " and more" : ""),
    workplace: j.workplace,
    salary: j.salary,
    posted_at: new Date(Date.parse(j.posted_at)).toISOString(),
    new_today: now - Date.parse(j.posted_at) <= DAY,
    url: j.url,
    apply_url: j.apply_url,
    summary: j.summary,
    source: j.source,
  }));
  log(`top ${out.length} from the last ${windowDays} days, in ${Date.now() - started} ms`);
  return { generated_at: new Date(now).toISOString(), window_days: windowDays, count: out.length, jobs: out };
}

module.exports = { getTopJobs, _test: { KEEP, DROP, summarise, htmlToText, range, payFrom, score, pick } };
