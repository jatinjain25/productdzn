// GET /api/jobs: today's top 10 product design jobs, live from the companies' own job boards.
// The edge keeps an answer for 6 hours and serves it stale for a day while it fetches a new one, so the boards
// are asked a few times a day at most. An empty answer is never cached. See api/_lib/jobs.js for what counts and why.
"use strict";
const { getTopJobs } = require("./_lib/jobs.js");

module.exports = async (req, res) => {
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("X-Content-Type-Options", "nosniff");
  if (req.method !== "GET" && req.method !== "HEAD") {
    res.statusCode = 405;
    res.setHeader("Allow", "GET, HEAD");
    return res.end('{"error":"method not allowed"}');
  }
  try {
    const data = await getTopJobs();
    if (!data.jobs.length) throw new Error("no jobs");
    res.setHeader("Cache-Control", "public, max-age=0, s-maxage=21600, stale-while-revalidate=86400");
    res.statusCode = 200;
    res.end(JSON.stringify(data));
  } catch {
    res.statusCode = 503;
    res.setHeader("Cache-Control", "no-store");
    res.end('{"error":"the job boards did not answer; the page shows its saved list"}');
  }
};
module.exports.config = { maxDuration: 20 };
