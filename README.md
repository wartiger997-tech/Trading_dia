# Trading_Dia

An interactive course on trading, investment and quant research. Every lesson is a
live 3D diagram you step through, with from-scratch code, a real open-source
excerpt, failure modes and exercises. The visual pattern (warm paper, isometric
3D tiles, curriculum tree, step timeline) is reverse-engineered from
[designed-to-scale.vercel.app](https://designed-to-scale.vercel.app/).

- 18 lessons · 7 modules · ~5h of reading
- 123 diagram nodes, each with an overview **and** an in-depth note
- Built with three.js, no runtime dependencies, no tracking

## Run it

Requires Node 18+.

```bash
npm start                 # build + serve at http://localhost:4173
# or
node scripts/serve.mjs
PORT=3000 node scripts/serve.mjs
```

## Build

```bash
npm run build             # writes index.html + lessons/ into the repo root
OUT_DIR=public npm run build   # writes a self-contained bundle into public/
```

## Validate

```bash
npm run validate
```

Checks the lesson pattern, every node's overview + depth note, step references,
embedded scene JSON, and all generated links/anchors.

## Deploy to Vercel

The repo includes `vercel.json`. Import it into Vercel and deploy — the build
command emits `public/` and Vercel serves it. You can also run:

```bash
vercel
```

## Layout

```
content/          lesson data (m1–m7) + in-depth node notes (details.mjs)
scripts/build.mjs static site generator
scripts/serve.mjs dependency-free local server
scripts/validate.mjs content + link validator
assets/           CSS, three.js runtime, icons, fonts
lessons/<slug>/   generated lesson pages
index.html        generated course map
```

Not investment advice. Markets can go to zero.