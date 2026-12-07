# productdzn

The website for [productdzn.com](https://productdzn.com): AI Product Design, a 90-day self-paced course for product, UI and UX designers. $499 once.

It is a static site: plain HTML, CSS and JavaScript, no build step and no backend.

| Page | What it holds |
|---|---|
| `index.html` | The letter: why the course exists, the salary math with sources, a 90-day planner, price, questions |
| `course.html` | The 90-day plan, who it is for, three live AI pattern demos, skills from real job posts, reviews |
| `curriculum.html` | All 6 phases, 18 modules and 103 lessons, with search and a free-only filter; free lessons play in place |
| `toolkit.html` | 79 Claude skills and prompts by part of the job; the 6 free ones download from `toolkit/` |

## Run it locally

```sh
python3 -m http.server 8000
```

Then open http://localhost:8000. Search (⌘K) needs a server because it fetches `assets/search.json`.

## What is where

- `assets/site.css`: the design system. Type and components follow [Glaze](https://design.how/systems/glaze) by design.how (MIT licence), set in Geist, with flat colour bands and one colour per phase of the 90 days.
- `assets/site.js`: search, the lesson player, the 90-day planner and its calendar file, the AI pattern demos, filters, the toolkit sheet and inspect mode (⇧I).
- `assets/brand/`: the productdzn logo and the ten icons as SVG (build, prototype, design, iterate, research, solve, user, product, create, ship), with the original artwork in `original/`.
- Lesson videos stream from Vercel Blob storage; they are not in this repository.

The pages are generated from the course content, so course numbers, lessons and reviews come from that source. Edit the copy there and rebuild, rather than editing these files by hand.
