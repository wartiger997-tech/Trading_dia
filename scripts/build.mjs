import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { curriculum, lessons, modules, totalMinutes } from "../content/index.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");

/* ------------------------------------------------------------------ utils */

const esc = (s) =>
  String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");

function md(s) {
  let h = esc(s);
  h = h.replace(/`([^`]+)`/g, "<code>$1</code>");
  h = h.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
  h = h.replace(/(^|[^*])\*([^*]+)\*/g, "$1<em>$2</em>");
  return h;
}

const KEYWORDS =
  "def|class|return|if|else|elif|for|while|in|not|and|or|import|from|as|with|try|except|finally|lambda|None|True|False|self|yield|async|await|pass|raise|assert|global|del|is|break|continue|function|const|let|var|new|this|SELECT|FROM|WHERE|ORDER|BY|LIMIT|CREATE|TABLE|BETWEEN|AND|OR";

function highlight(code) {
  const re = new RegExp(
    "(#[^\\n]*|//[^\\n]*|--[^\\n]*)" +
      '|("(?:[^"\\\\]|\\\\.)*"|\'(?:[^\'\\\\]|\\\\.)*\')' +
      "|\\b(" + KEYWORDS + ")\\b" +
      "|\\b(\\d+(?:\\.\\d+)?)\\b",
    "g"
  );
  return esc(code).replace(re, (m, c, s, k, n) => {
    if (c) return '<span class="tok-c">' + c + "</span>";
    if (s) return '<span class="tok-s">' + s + "</span>";
    if (k) return '<span class="tok-k">' + k + "</span>";
    if (n) return '<span class="tok-n">' + n + "</span>";
    return m;
  });
}

const json = (o) =>
  JSON.stringify(o, null, 0).replace(/</g, "\\u003c").replace(/>/g, "\\u003e");

/* --------------------------------------------------------------- fragments */

const LOGO = `<svg class="brand__logo" viewBox="0 0 32 32" aria-hidden="true">
  <path d="M16 10.6V15.4M8.2 19.4V15.4H23.8V18.6" fill="none" stroke="#1d1b18" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>
  <rect x="9" y="2.4" width="14" height="8.6" rx="2.6" fill="#fcd4ad" stroke="#1d1b18" stroke-width="2"/>
  <rect x="2" y="19.4" width="12.4" height="9" rx="2.6" fill="#a9c5e8" stroke="#1d1b18" stroke-width="2"/>
  <path d="M18 20.4V27.2A5.8 2.2 0 0 0 29.6 27.2V20.4Z" fill="#cbbae6" stroke="#1d1b18" stroke-width="1.6"/>
  <ellipse cx="23.8" cy="20.4" rx="5.8" ry="2.2" fill="#ece4f6" stroke="#1d1b18" stroke-width="1.6"/>
</svg>`;

const ICON = {
  search: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5L21 21"/></svg>`,
  menu: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><path d="M4 7h16M4 12h16M4 17h16"/></svg>`,
  chev: `<svg class="chapter__chev" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M6 9l6 6 6-6"/></svg>`,
  fit: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>`,
  rotl: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><path d="M4 12a8 8 0 1 0 3-6.2"/><path d="M4 4v5h5"/></svg>`,
  rotr: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><path d="M20 12a8 8 0 1 1-3-6.2"/><path d="M20 4v5h-5"/></svg>`,
  flag: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><path d="M5 21V4M5 4h11l-2 4 2 4H5"/></svg>`
};

function topbar(prefix, active) {
  return `<header class="topbar">
  <button class="iconbtn menu-btn" id="menu-btn" aria-label="Open course menu" aria-expanded="false">${ICON.menu}</button>
  <a class="brand" href="${prefix}index.html">${LOGO}<span class="brand__name">Trading<em>_dia</em></span></a>
  <span class="brand__tag">interactive course</span>
  <div class="topbar__spacer"></div>
  <button class="searchbtn" id="search-btn" aria-label="Search lessons">${ICON.search}<span>Search lessons</span><kbd>/</kbd></button>
  <button class="iconbtn" id="theme-btn" aria-label="Toggle theme"></button>
</header>`;
}

function sidebar(prefix, currentSlug) {
  const current = lessons.find((l) => l.slug === currentSlug);
  const cur = curriculum.map((m) => {
    const open = current && current.module === m.id;
    return `<div class="chapter" data-open="${open ? "true" : "false"}">
      <button class="chapter__head" type="button" aria-expanded="${open ? "true" : "false"}">
        <span class="chapter__num">${m.num}</span>
        <span class="chapter__dot" style="background:var(--${m.color}-tile)"></span>
        <span class="chapter__title">${esc(m.title)}</span>
        <span class="chapter__count">${m.lessons.length}</span>
        ${ICON.chev}
      </button>
      <div class="chapter__lessons">${m.lessons
        .map(
          (l) => `<a class="lesson-link" data-slug="${l.slug}" href="${prefix}${l.url}"${
            l.slug === currentSlug ? ' aria-current="page"' : ""
          }><span class="lesson-link__mark">✓</span><span class="lesson-link__text">${esc(
            l.title
          )}</span></a>`
        )
        .join("")}</div>
    </div>`;
  }).join("");

  return `<aside class="sidebar" id="sidebar">
  <div class="tree-root">The quant stack<span class="tree-root__meta">${lessons.length} lessons</span></div>
  <nav class="course" aria-label="Course">${cur}</nav>
  <div class="sidebar__foot">
    ${lessons.length} lessons · ${modules.length} modules · ${Math.round(totalMinutes / 60)}h of reading.<br>
    Progress is saved in your browser. <a href="${prefix}index.html">Course map</a>.
  </div>
</aside>`;
}

function codeBlock(c) {
  return `<div class="code">
  <div class="code__bar"><span class="lang">${esc(c.lang || "text")}</span>${
    c.file ? `<span class="src">${esc(c.file)}</span>` : ""
  }<button class="code__copy" type="button">copy</button></div>
  <pre><code>${highlight(c.code)}</code></pre>
</div>`;
}

function section(id, num, title, body) {
  return `<section id="${id}"><h2><span class="h2num">${num}</span>${title}</h2>${body}</section>`;
}

function renderLesson(l, idx) {
  const prefix = "../../";
  const prev = lessons[idx - 1];
  const next = lessons[idx + 1];
  const parts = [];
  let n = 0;
  const nn = () => String(++n).padStart(2, "0");

  // 01 — idea
  let idea = l.idea.map((p) => `<p>${md(p)}</p>`).join("");
  if (l.table) {
    idea += `<div class="tablewrap"><table><thead><tr>${l.table.head
      .map((h) => `<th>${esc(h)}</th>`)
      .join("")}</tr></thead><tbody>${l.table.rows
      .map((r) => `<tr>${r.map((c) => `<td>${md(c)}</td>`).join("")}</tr>`)
      .join("")}</tbody></table></div>`;
  }
  parts.push(section("idea", nn(), "The idea", idea));

  // 02 — scratch
  if (l.scratch) {
    let b = l.scratch.notes.map((x) => `<li>${md(x)}</li>`).join("");
    b = `<ul>${b}</ul>`;
    parts.push(
      section(
        "scratch",
        nn(),
        "Build it from scratch",
        codeBlock({ ...l.scratch, src: l.scratch.file }) + b
      )
    );
  }

  // 03 — field
  if (l.field) {
    let b = `<p class="lede">From <strong>${esc(l.field.repo)}</strong> — <a href="${l.field.url}" target="_blank" rel="noopener">${esc(
      l.field.title
    )}</a>.</p>`;
    b += codeBlock({ lang: "text", code: l.field.code, file: l.field.repo });
    b += `<ul>${l.field.notes.map((x) => `<li>${md(x)}</li>`).join("")}</ul>`;
    parts.push(section("field", nn(), "From the field", b));
  }

  // 04 — pitfalls
  if (l.pitfalls && l.pitfalls.length) {
    const b = l.pitfalls
      .map(
        (p, i) =>
          `<div class="callout callout--warn"><span class="callout__icon">!</span><div class="callout__body"><p>${md(
            p
          )}</p></div></div>`
      )
      .join("");
    parts.push(section("pitfalls", nn(), "Where it goes wrong", b));
  }

  // 05 — exercise
  if (l.exercise) {
    const b = `<div class="exercise"><div class="exercise__title">${ICON.flag || ""}${esc(
      l.exercise.title || "Try it"
    )}</div><ol>${l.exercise.items
      .map((x) => `<li>${md(x)}</li>`)
      .join("")}</ol></div>`;
    parts.push(section("exercise", nn(), "Do the work", b));
  }

  // 06 — deeper
  if (l.deeper && l.deeper.length) {
    const b = `<p>Twelve minutes of reading is a start. These are the sources worth your next hour.</p><div class="deeper">${l.deeper
      .map(
        (d) =>
          `<a href="${d.url}" target="_blank" rel="noopener"><b>${esc(
            d.title
          )} ↗</b><span>${esc(d.author)}${d.note ? " · " + esc(d.note) : ""}</span></a>`
      )
      .join("")}</div>`;
    parts.push(section("deeper", nn(), "Go deeper", b));
  }

  const toc = parts
    .map((p) => {
      const id = p.match(/id="([^"]+)"/)[1];
      const title = p.match(/<h2>.*?<\/span>(.*?)<\/h2>/s)[1];
      return `<a href="#${id}">${esc(title)}</a>`;
    })
    .join("");

  const scene = { nodes: l.scene.nodes, links: l.scene.links, steps: l.steps };
  const legend = (l.scene.legend || [])
    .map(
      ([c, t]) =>
        `<span><i style="background:var(--${c}-tile)"></i>${esc(t)}</span>`
    )
    .join("");

  const searchIndex = curriculum.map((m) => ({
    ...m,
    lessons: m.lessons.map((x) => ({ ...x, url: prefix + x.url }))
  }));

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(l.title)} — Trading_Dia</title>
<meta name="description" content="${esc(l.subtitle)}">
<meta name="theme-color" content="#f4ebe0">
<link rel="icon" href="${prefix}assets/favicon.svg" type="image/svg+xml">
<link rel="stylesheet" href="${prefix}assets/css/style.css">
<script>try{var t=JSON.parse(localStorage.getItem('qdt:theme'));if(t==='dark'||t==='light')document.documentElement.dataset.theme=t;}catch(e){}</script>
</head>
<body data-lesson="${l.slug}">
<a class="skip" href="#main">Skip to content</a>
${topbar(prefix)}
<div class="drawer-backdrop"></div>
<div class="shell">
  ${sidebar(prefix, l.slug)}
  <main class="main" id="main">
    <article class="lesson">
      <header class="lesson-head">
        <div class="lesson-head__row">
          <span class="eyebrow">${esc(l.moduleNum)} · ${esc(l.moduleTitle)}</span>
          <span class="pill">${esc(l.num)} / ${String(modules.find((m) => m.id === l.module).lessons.length).padStart(2, "0")}</span>
          <span class="pill">${l.minutes} min</span>
          ${(l.tags || [])
            .map((t) => `<span class="pill">${esc(t)}</span>`)
            .join("")}
        </div>
        <h1 class="lesson-title">${esc(l.title)}</h1>
        <p class="lesson-sub">${esc(l.subtitle)}</p>
        <div class="lesson-meta">
          <span><strong>${l.steps.length}</strong> interactive steps</span>
          <span><strong>${l.scene.nodes.length}</strong> components</span>
          <span>click any tile for notes + depth</span>
        </div>
      </header>

      <section class="stage-card" aria-label="Interactive diagram">
        <div class="stage" id="stage">
          <div class="stage__hud">
            <div class="stage__caption"></div>
            <div class="stage__tools">
              <button class="tool" id="tool-rotl" type="button" aria-label="Rotate left">${ICON.rotl}</button>
              <button class="tool" id="tool-rotr" type="button" aria-label="Rotate right">${ICON.rotr}</button>
              <button class="tool" id="tool-fit" type="button" aria-label="Reset view">${ICON.fit}</button>
            </div>
          </div>
          <div class="stage__legend">${legend}</div>
          <div class="stage__hint">drag to orbit · scroll to zoom · click a tile</div>
          <div class="inspector" id="inspector" hidden>
            <div class="inspector__top"><span class="inspector__dot"></span><span class="inspector__title"></span><button class="inspector__close" type="button" aria-label="Close">×</button></div>
            <div class="inspector__body"></div>
          </div>
        </div>
        <div class="timeline" id="timeline">
          <div class="timeline__head"><span class="eyebrow">Walkthrough</span><span class="timeline__count" id="step-count">1 / ${l.steps.length}</span></div>
          <div class="timeline__track"><div class="timeline__rail"></div><div class="timeline__fill"></div></div>
        </div>
        <div class="stage-foot">
          <button class="btn btn--ghost" id="prev-step" type="button">← Back</button>
          <button class="btn btn--primary" id="next-step" type="button"><span id="next-label">Next step</span> →</button>
          <span class="stage-foot__spacer"></span>
          <span class="stage-foot__note">hidden tiles appear only when you click +</span>
        </div>
      </section>

      <div class="prose">${parts.join("\n")}</div>

      <nav class="lesson-nav" aria-label="Lesson navigation">
        ${
          prev
            ? `<a href="${prefix}${prev.url}"><small>← Previous</small><b>${esc(prev.title)}</b></a>`
            : `<a href="${prefix}index.html"><small>← Course map</small><b>Start here</b></a>`
        }
        ${
          next
            ? `<a class="next" href="${prefix}${next.url}"><small>Next →</small><b>${esc(next.title)}</b></a>`
            : `<a class="next" href="${prefix}index.html"><small>Finish →</small><b>Back to the map</b></a>`
        }
      </nav>
    </article>
  </main>
  <aside class="rail">
    <div class="rail__block"><div class="rail__title">Walkthrough</div><div class="rail__steps" id="rail-steps"></div></div>
    <div class="rail__block"><div class="rail__title">On this page</div><nav class="rail__toc">${toc}</nav></div>
    <div class="rail__block"><div class="rail__note">Every diagram is live 3D. Drag to orbit, scroll to zoom, click a tile for the overview and the in-depth notes. Use ← → to step.</div></div>
  </aside>
</div>
<div class="tip" id="tip"></div>
<div class="sx" id="sx" hidden>
  <div class="sx__dialog" role="dialog" aria-modal="true" aria-label="Search lessons">
    <input class="sx__input" type="text" placeholder="Search lessons — order book, backtest, Kelly…" autocomplete="off">
    <div class="sx__list"></div>
    <div class="sx__foot"><span><kbd>↑</kbd><kbd>↓</kbd> navigate</span><span><kbd>enter</kbd> open</span><span><kbd>esc</kbd> close</span></div>
  </div>
</div>
<script type="application/json" id="scene-data">${json(scene)}</script>
<script type="application/json" id="curriculum-data">${json(searchIndex)}</script>
<script src="${prefix}assets/vendor/three.min.js"></script>
<script src="${prefix}assets/js/icons.js"></script>
<script src="${prefix}assets/js/stage3d.js"></script>
<script src="${prefix}assets/js/app.js"></script>
</body>
</html>`;
}

/* -------------------------------------------------------------- home page */

function home() {
  const prefix = "";
  const mods = modules
    .map(
      (m) => `<div class="modcard">
      <div class="modcard__head">
        <span class="modcard__num">${m.num}</span>
        <span class="modcard__dot" style="background:var(--${m.color}-tile)"></span>
        <span class="modcard__title">${esc(m.title)}</span>
        <span class="modcard__count">${m.lessons.length}</span>
      </div>
      <div class="modcard__list">${m.lessons
        .map(
          (l, i) =>
            `<a href="${l.url}"><i>${String(i + 1).padStart(2, "0")}</i><span>${esc(
              l.title
            )}</span><em>${l.minutes}m</em></a>`
        )
        .join("")}</div>
    </div>`
    )
    .join("");

  const heroScene = {
    nodes: [
      { id: "data", x: -3, z: 0, color: "blue", glyph: "db", label: "Market data" },
      { id: "features", x: -1, z: 0, color: "green", glyph: "cpu", label: "Features" },
      { id: "model", x: 1, z: 0, color: "violet", glyph: "target", label: "Alpha model" },
      { id: "backtest", x: 3, z: 0, color: "orange", glyph: "chart", label: "Backtest" },
      { id: "risk", x: 3, z: 2, color: "rose", glyph: "shield", label: "Risk" },
      { id: "exec", x: 1, z: 2, color: "teal", glyph: "exchange", label: "Execution" },
      { id: "book", x: -1, z: 2, color: "sand", glyph: "layers", label: "Portfolio" },
      { id: "monitor", x: -3, z: 2, color: "olive", glyph: "pulse", label: "Monitor" }
    ],
    links: [
      { from: "data", to: "features" },
      { from: "features", to: "model" },
      { from: "model", to: "backtest" },
      { from: "backtest", to: "risk" },
      { from: "risk", to: "exec" },
      { from: "exec", to: "book" },
      { from: "book", to: "monitor" },
      { from: "monitor", to: "data" }
    ],
    steps: []
  };

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Trading_Dia — an interactive course on trading &amp; quant research</title>
<meta name="description" content="An interactive course on trading, investment and quant research: build a market-data pipeline, a backtester, a matching engine and a risk layer from scratch — each idea is a live 3D diagram you step through.">
<meta name="theme-color" content="#f4ebe0">
<link rel="icon" href="assets/favicon.svg" type="image/svg+xml">
<link rel="stylesheet" href="assets/css/style.css">
<script>try{var t=JSON.parse(localStorage.getItem('qdt:theme'));if(t==='dark'||t==='light')document.documentElement.dataset.theme=t;}catch(e){}</script>
</head>
<body>
<a class="skip" href="#main">Skip to content</a>
${topbar(prefix)}
<div class="drawer-backdrop"></div>
<main class="home" id="main">
  <section class="hero">
    <div class="hero__copy">
      <span class="eyebrow">Trading · Investment · Quant research</span>
      <h1>Learn the machine<br><em>behind the price.</em></h1>
      <p>An interactive course that takes you from a limit order book to a live risk layer. Every idea is a 3D diagram you step through: build the data pipeline, the backtester, the matching engine and the portfolio — from scratch, with the code and the failure modes.</p>
      <div class="hero__cta">
        <a class="btn btn--primary" href="${lessons[0].url}">Start with the order book →</a>
        <a class="btn" href="#curriculum">Browse all ${lessons.length} lessons</a>
      </div>
      <div class="hero__stats">
        <div class="hero__stat"><b>${lessons.length}</b><span>lessons</span></div>
        <div class="hero__stat"><b>${modules.length}</b><span>modules</span></div>
        <div class="hero__stat"><b>${Math.round(totalMinutes / 60)}h</b><span>of reading</span></div>
        <div class="hero__stat"><b>3D</b><span>live diagrams</span></div>
      </div>
    </div>
    <div class="hero__stage" id="hero-stage">
      <span class="hero__badge">the quant stack</span>
      <span class="hero__scroll">drag to orbit · click a tile</span>
    </div>
  </section>

  <div class="section-head" id="curriculum"><h2>The curriculum</h2><span>${lessons.length} lessons · ${modules.length} modules · start anywhere</span></div>
  <div class="mods">${mods}</div>

  <div class="section-head"><h2>The loop</h2><span>the same five steps, at every scale</span></div>
  <div class="path">
    <div class="path__item"><b>01 · Research</b>Form a hypothesis, find a signal, measure the IC. Most of the work is not losing to yourself.</div>
    <div class="path__item"><b>02 · Backtest</b>Simulate with a fill model, costs and a point-in-time universe. If it only works without costs, it does not work.</div>
    <div class="path__item"><b>03 · Size</b>Convert conviction into exposure with volatility targeting and risk budgets. This is where survival is decided.</div>
    <div class="path__item"><b>04 · Execute</b>Slice the order, cross the spread deliberately, and reconcile against the venue. The venue is always right.</div>
    <div class="path__item"><b>05 · Monitor</b>Attribute the P&L, watch the latency tail, and keep a tested kill switch within one action.</div>
  </div>

  <div class="section-head"><h2>How to use this</h2><span>no build step, no account</span></div>
  <div class="path">
    <div class="path__item"><b>Step the diagram</b>Use ← → or the timeline. Hidden components appear only when you click their pulsing + hotspot.</div>
    <div class="path__item"><b>Inspect any tile</b>Hover to lift it, click to open the notes — a short overview plus an in-depth explanation. Drag to orbit, scroll to zoom, and use the fit button to reset.</div>
    <div class="path__item"><b>Read the code</b>Every lesson has a from-scratch implementation and a short excerpt from a real open-source project, with the source linked.</div>
    <div class="path__item"><b>Do the exercise</b>Each lesson ends with three concrete tasks. The exercises are the course; the reading is the setup.</div>
  </div>

  <div class="home__foot">
    <span>Trading_Dia · an interactive course</span>
    <a href="${lessons[0].url}">Start here</a>
    <span>Built with three.js · no tracking · progress stays in your browser</span>
    <span>Not investment advice. Markets can go to zero.</span>
  </div>
</main>
<div class="tip" id="tip"></div>
<div class="sx" id="sx" hidden>
  <div class="sx__dialog" role="dialog" aria-modal="true" aria-label="Search lessons">
    <input class="sx__input" type="text" placeholder="Search lessons — order book, backtest, Kelly…" autocomplete="off">
    <div class="sx__list"></div>
    <div class="sx__foot"><span><kbd>↑</kbd><kbd>↓</kbd> navigate</span><span><kbd>enter</kbd> open</span><span><kbd>esc</kbd> close</span></div>
  </div>
</div>
<script type="application/json" id="hero-scene">${json(heroScene)}</script>
<script type="application/json" id="curriculum-data">${json(curriculum)}</script>
<script src="assets/vendor/three.min.js"></script>
<script src="assets/js/icons.js"></script>
<script src="assets/js/stage3d.js"></script>
<script src="assets/js/app.js"></script>
</body>
</html>`;
}

/* ------------------------------------------------------------------ build */

// Build to the repo root by default. Set OUT_DIR=public (as Vercel does) to
// emit a self-contained static bundle with assets copied alongside the pages.
const OUT = process.env.OUT_DIR
  ? path.resolve(ROOT, process.env.OUT_DIR)
  : ROOT;

if (OUT !== ROOT) {
  fs.rmSync(OUT, { recursive: true, force: true });
  fs.mkdirSync(OUT, { recursive: true });
  fs.cpSync(path.join(ROOT, "assets"), path.join(OUT, "assets"), {
    recursive: true
  });
}

fs.writeFileSync(path.join(OUT, "index.html"), home());

let count = 0;
lessons.forEach((l, i) => {
  const dir = path.join(OUT, "lessons", l.slug);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, "index.html"), renderLesson(l, i));
  count++;
});

console.log(
  `built ${path.relative(ROOT, OUT) || "."}/index.html + ${count} lesson pages`
);
console.log(
  `lessons: ${lessons.length}, modules: ${modules.length}, ~${Math.round(
    totalMinutes / 60
  )}h`
);