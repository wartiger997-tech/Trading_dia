/* Validate the course content and generated output.
 *
 * Run with: node scripts/validate.mjs
 *
 * This is the "100% clone of patterns" guard: every lesson must have the same
 * section skeleton, every diagram node must carry both an overview and an
 * in-depth note, and every generated link/anchor must resolve.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { lessons, modules, curriculum } from "../content/index.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const errors = [];
const warnings = [];
const fail = (msg) => errors.push(msg);

// ---------------------------------------------------------------- structure

const REQUIRED = ["idea", "scratch", "field", "pitfalls", "exercise", "deeper", "scene", "steps"];
const seen = new Set();

if (!modules.length) fail("no modules defined");
if (new Set(modules.map((m) => m.id)).size !== modules.length) fail("duplicate module id");
if (new Set(modules.map((m) => m.num)).size !== modules.length) fail("duplicate module number");

for (const l of lessons) {
  if (seen.has(l.slug)) fail(`duplicate slug: ${l.slug}`);
  seen.add(l.slug);

  for (const key of REQUIRED) {
    if (!l[key] || (Array.isArray(l[key]) && !l[key].length)) {
      fail(`${l.slug}: missing required section "${key}"`);
    }
  }
  if (!l.title || !l.subtitle) fail(`${l.slug}: missing title/subtitle`);
  if (!(l.minutes > 0)) fail(`${l.slug}: invalid minutes`);
  if (!Array.isArray(l.tags) || !l.tags.length) warnings.push(`${l.slug}: no tags`);

  // diagram nodes
  const nodes = (l.scene && l.scene.nodes) || [];
  if (nodes.length < 6) warnings.push(`${l.slug}: only ${nodes.length} diagram nodes`);
  const ids = new Set();
  for (const n of nodes) {
    if (!n.id) fail(`${l.slug}: node without id`);
    if (ids.has(n.id)) fail(`${l.slug}: duplicate node id "${n.id}"`);
    ids.add(n.id);
    if (!n.label) fail(`${l.slug}/${n.id}: missing label`);
    if (!n.glyph) fail(`${l.slug}/${n.id}: missing glyph`);
    if (!/^#[0-9a-f]{3,8}$/i.test(n.color || "") && !["sand", "green", "violet", "orange", "blue", "rose", "teal", "olive"].includes(n.color)) {
      fail(`${l.slug}/${n.id}: invalid color "${n.color}"`);
    }
    if (typeof n.x !== "number" || typeof n.z !== "number") fail(`${l.slug}/${n.id}: missing x/z`);
    const info = n.info || {};
    if (!info.title) fail(`${l.slug}/${n.id}: info.title missing`);
    if (!Array.isArray(info.body) || !info.body.length) fail(`${l.slug}/${n.id}: info.body missing`);
    if (!Array.isArray(info.detail) || !info.detail.length) {
      fail(`${l.slug}/${n.id}: info.detail missing (depth layer)`);
    }
  }

  // links
  for (const link of (l.scene && l.scene.links) || []) {
    if (!ids.has(link.from)) fail(`${l.slug}: link from unknown node "${link.from}"`);
    if (!ids.has(link.to)) fail(`${l.slug}: link to unknown node "${link.to}"`);
  }

  // steps
  if (!l.steps.length) fail(`${l.slug}: no steps`);
  l.steps.forEach((s, i) => {
    if (!s.title) fail(`${l.slug}: step ${i + 1} missing title`);
    if (!s.caption) fail(`${l.slug}: step ${i + 1} missing caption`);
    for (const f of s.focus || []) if (!ids.has(f)) fail(`${l.slug}: step ${i + 1} focus unknown node "${f}"`);
    for (const r of s.reveal || []) if (!ids.has(r)) fail(`${l.slug}: step ${i + 1} reveal unknown node "${r}"`);
  });

  // code blocks
  for (const [kind, c] of [["scratch", l.scratch], ["field", l.field]]) {
    if (!c || !c.code) fail(`${l.slug}: ${kind} code missing`);
    if (c && c.lang === "python" && kind === "scratch") {
      // Lightweight checks that catch the common indentation/return bugs.
      const lines = c.code.split("\n");
      lines.forEach((line, i) => {
        if (/^\s{0,3}return\b/.test(line) && i > 0) {
          fail(`${l.slug}: ${kind} line ${i + 1} has a suspiciously shallow return`);
        }
      });
    }
  }

  // exercise should be actionable
  if (l.exercise && (!Array.isArray(l.exercise.items) || l.exercise.items.length < 3)) {
    warnings.push(`${l.slug}: exercise has fewer than 3 items`);
  }
}

// ------------------------------------------------------------ generated html

for (const l of lessons) {
  const file = path.join(ROOT, "lessons", l.slug, "index.html");
  if (!fs.existsSync(file)) {
    fail(`missing generated page: lessons/${l.slug}/index.html`);
    continue;
  }
  const html = fs.readFileSync(file, "utf8");
  const dir = path.dirname(file);
  for (const m of html.matchAll(/(?:href|src)="([^"]+)"/g)) {
    const u = m[1];
    if (/^(#|https?:|mailto:|data:)/.test(u)) continue;
    const abs = path.normalize(path.join(dir, u.split("#")[0]));
    if (!fs.existsSync(abs)) fail(`${l.slug}: broken link ${u}`);
  }
  const ids = [...html.matchAll(/\sid="([^"]+)"/g)].map((x) => x[1]);
  const dup = [...new Set(ids.filter((x, i) => ids.indexOf(x) !== i))];
  if (dup.length) fail(`${l.slug}: duplicate HTML ids ${dup.join(", ")}`);
}

const homeFile = path.join(ROOT, "index.html");
if (!fs.existsSync(homeFile)) fail("missing generated index.html");
else {
  const html = fs.readFileSync(homeFile, "utf8");
  for (const m of html.matchAll(/(?:href|src)="([^"]+)"/g)) {
    const u = m[1];
    if (/^(#|https?:|mailto:|data:)/.test(u)) continue;
    if (!fs.existsSync(path.join(ROOT, u.split("#")[0]))) fail(`index.html: broken link ${u}`);
  }
}

// ------------------------------------------------------------------ report

const totalNodes = lessons.reduce((a, l) => a + l.scene.nodes.length, 0);
const totalDetails = lessons.reduce(
  (a, l) => a + l.scene.nodes.filter((n) => n.info && n.info.detail && n.info.detail.length).length,
  0
);

console.log(`lessons: ${lessons.length}  modules: ${modules.length}  nodes: ${totalNodes}  depth notes: ${totalDetails}`);
if (warnings.length) {
  console.log(`\n${warnings.length} warning(s):`);
  warnings.forEach((w) => console.log("  ! " + w));
}
if (errors.length) {
  console.log(`\n${errors.length} error(s):`);
  errors.forEach((e) => console.log("  x " + e));
  process.exit(1);
}
console.log("\nOK — structure, depth notes, steps and links all valid.");