# productdzn

The website for [productdzn.com](https://productdzn.com): AI Product Design, a self-paced course for product, UI and UX designers. Monthly, or Lifetime at $499 once.

It is a static site: plain HTML, CSS and JavaScript, no build step and no backend.

| Page | What it holds |
|---|---|
| `index.html` | Home: the course in six phases, what you ship, who it is for, reviews, pricing, questions |
| `course.html` | The course and its full curriculum: 18 modules and 103 lessons, each opening to its written part; the 28 free lessons play and open in full to read. Real AI product design job posts, what you get, reviews, pricing, questions |
| `toolkit.html` | Claude skills and prompts by part of the job; the free ones download from `toolkit/` |
| `ui-library.html` | Animated components and UI pieces for a portfolio site; the pieces run live from `assets/ui-pieces/` |
| `curriculum.html` | Forwards to `course.html#curriculum` |

## Run it locally

```sh
python3 -m http.server 8000
```

Then open http://localhost:8000. Search (⌘K) needs a server because it fetches `assets/search.json`.

## What is where

- `assets/site.css`: the design system. Type and components follow [Glaze](https://design.how/systems/glaze) by design.how (MIT licence), set in Geist, in plum, yellow and cream with pastel colour fields.
- `assets/site.js`: search, the lesson player, the lesson reader, the curriculum and job filters, the running reviews and logos, the toolkit sheet and inspect mode (⇧I).
- `assets/read.json`: the 28 free lessons in full, for the reader. `assets/screens/` holds their screenshots, `assets/jobs/` the company logos, `assets/ui/` pictures of the UI components.
- `assets/brand/`: the productdzn logo and the ten icons as SVG (build, prototype, design, iterate, research, solve, user, product, create, ship), with the original artwork in `original/`.
- Lesson videos stream from Vercel Blob storage; they are not in this repository.

The pages are generated from the course content, so course numbers, lessons and reviews come from that source. Edit the copy there and rebuild, rather than editing these files by hand.
