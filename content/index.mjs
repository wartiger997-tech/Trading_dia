import m1 from "./m1.mjs";
import m2 from "./m2.mjs";
import m3 from "./m3.mjs";
import m4 from "./m4.mjs";
import m5 from "./m5.mjs";
import m6 from "./m6.mjs";
import m7 from "./m7.mjs";
import details from "./details.mjs";

export const modules = [
  { id: "foundations", num: "01", title: "Foundations", color: "sand", blurb: "What a market actually is.", lessons: m1 },
  { id: "data", num: "02", title: "Data", color: "green", blurb: "Turning a firehose into a dataset.", lessons: m2 },
  { id: "research", num: "03", title: "Research", color: "violet", blurb: "Statistics, factors, self-deception.", lessons: m3 },
  { id: "backtesting", num: "04", title: "Backtesting", color: "orange", blurb: "Engines, assumptions and costs.", lessons: m4 },
  { id: "execution", num: "05", title: "Execution", color: "blue", blurb: "Matching, making, slicing.", lessons: m5 },
  { id: "risk", num: "06", title: "Risk", color: "rose", blurb: "Sizing, tails and survival.", lessons: m6 },
  { id: "production", num: "07", title: "Production", color: "teal", blurb: "Live money, monitors, kill switches.", lessons: m7 }
];

// Enrich lessons with module context and canonical URLs.
export const lessons = [];
for (const mod of modules) {
  mod.lessons.forEach((l, i) => {
    l.module = mod.id;
    l.moduleTitle = mod.title;
    l.moduleNum = mod.num;
    l.color = mod.color;
    l.num = String(i + 1).padStart(2, "0");
    l.url = `lessons/${l.slug}/`;

    // Merge the in-depth notes into each node without touching the lesson
    // files. The short `body` stays the overview; `detail` is the depth layer.
    const deep = details[l.slug] || {};
    (l.scene.nodes || []).forEach((n) => {
      const extra = deep[n.id];
      if (!extra) return;
      n.info = { ...(n.info || {}), detail: extra };
    });

    lessons.push(l);
  });
}

export const bySlug = Object.fromEntries(lessons.map((l) => [l.slug, l]));

// Curriculum shape consumed by the sidebar, search index and home page.
export const curriculum = modules.map((m) => ({
  id: m.id,
  num: m.num,
  title: m.title,
  color: m.color,
  blurb: m.blurb,
  lessons: m.lessons.map((l) => ({
    slug: l.slug,
    title: l.title,
    blurb: l.subtitle,
    minutes: l.minutes,
    url: l.url
  }))
}));

export const totalMinutes = lessons.reduce((a, l) => a + l.minutes, 0);