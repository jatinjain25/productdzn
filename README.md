# productdzn

The website for [productdzn.com](https://productdzn.com): AI Product Design, a self-paced course for product, UI and UX designers. $15 a month, $30 every 3 months, or Lifetime at $139 once.

It is a static site: plain HTML, CSS and JavaScript, with no build step. One small serverless function, `api/jobs.js`, reads today’s product design jobs from the companies’ own job boards.

| Page | What it holds |
|---|---|
| `index.html` | Home: the six phases as cards with their modules, what you ship, who it is for, reviews, the plans in brief, questions |
| `course.html` | The course: the curriculum on the left (Phase 1 open), the six phases as colour cards, the 28 free lessons by phase, and questions about the course. The full curriculum the generator writes sits in a `<template>` here, never shown |
| `phase-1.html` … `phase-6.html` | A page per phase: its colour header, its modules (what you can do after each, what you build) and their lessons, each opening to its own page; the curriculum on the left with that phase open. Written by `scripts/derive-course.js` |
| `pricing.html` | The three plans, a comparison, what you get, reviews, and questions about paying and refunds |
| `jobs.html` | Today’s top 10 product design jobs (from `/api/jobs`, or the saved `assets/jobs-today.json`), how to apply, the hand-picked AI product design posts and the lessons for each skill |
| `lessons/` | A page for every lesson |
| `toolkit.html` | Claude skills and prompts by part of the job; the free ones download from `toolkit/` |
| `ui-library.html` | Animated components and UI pieces for a portfolio site; the pieces run live from `assets/ui-pieces/` |
| `curriculum.html` | Forwards to `course.html#curriculum`. Old links to `course.html#module-N`, `#phase-N` and `#lesson-X-Y` forward to the phase's page |

## Run it locally

```sh
python3 -m http.server 8000
```

Then open http://localhost:8000. Search (⌘K) needs a server because it fetches `assets/search.json`.

## What is where

- `assets/site.css`: the design system. Type and components follow [Glaze](https://design.how/systems/glaze) by design.how (MIT licence), set in Geist, in plum, yellow and cream with pastel colour fields.
- `assets/site.js`: search, the lesson player, the lesson reader, the curriculum and job filters, the running reviews and logos, the toolkit sheet and inspect mode (⇧I).
- `assets/read.json`: the 28 free lessons in full, for the reader. `assets/screens/` holds their screenshots, `assets/jobs/` the company logos, `assets/ui/` pictures of the UI components.
- `assets/icons.svg`: the icons for the phases and modules, and a few for the jobs page, drawn from [Lucide](https://lucide.dev) (ISC licence; see `assets/LICENSE-lucide.txt`). Pages use them as `<svg class="ico-l"><use href="assets/icons.svg?v=…#mo-7"/></svg>`, so a preview needs a server, not file://.
- `assets/jobs-today.json`: the saved list the jobs page shows when `/api/jobs` can't answer. `api/_lib/jobs.js` holds the job boards, what counts as a product design role, and the ranking.
- `assets/brand/`: the productdzn logo and the ten icons as SVG (build, prototype, design, iterate, research, solve, user, product, create, ship), with the original artwork in `original/`.
- Lesson videos stream from Vercel Blob storage; they are not in this repository.

The pages are generated from the course content, so course numbers, lessons and reviews come from that source. Edit the copy there and rebuild, rather than editing these files by hand.

## Scripts

Plain Node, no packages. After the pages are rebuilt, run them in this order:

```sh
node scripts/derive-course.js                 # the home and course cards, the course tree, the free list and the six phase pages, from the course
node scripts/nav-v2.js                        # the nav on every page, links to Jobs and Pricing, phase colours on lesson pages
node scripts/jobs.js > assets/jobs-today.json # a fresh saved list of today's jobs
node scripts/bump-v.js                        # the ?v= on site.css, site.js and icons.svg in every page
```
