// node scripts/check-texts.mjs: lists what is said on screen and has no translation yet. Looks at t("…") and at the word lists shown through t().
import { readFileSync, readdirSync, statSync } from "node:fs";
import { stripTypeScriptTypes } from "node:module";
import { join } from "node:path";
const walk = (dir) => readdirSync(dir).flatMap((name) => { const at = join(dir, name); return statSync(at).isDirectory() ? walk(at) : /\.tsx?$/.test(at) ? [at] : []; });
const known = new Set();
// The dictionaries, read by the compiler of Node itself.
const table = async (file, name) => (await import(`data:text/javascript,${encodeURIComponent(stripTypeScriptTypes(readFileSync(file, "utf8").replace(/^import .*$/gm, "").replace(/^const (fr|column|newer|tables)\b.*?=/m, (line) => (line.startsWith("const fr") ? line.replace("const", "export const") : line)).split("\nconst newer")[0]))}`))[name];
const fr = await table("lib/i18n.ts", "fr"), more = await table("lib/i18n-more.ts", "more"), second = await table("lib/i18n-v2.ts", "second");
for (const key of new Set([...Object.keys(more), ...Object.keys(second), ...Object.keys(fr)])) if (second[key] ? second[key].length === 5 && second[key].every(Boolean) : fr[key] && more[key]?.every(Boolean)) known.add(key);
// A value of the text that is lost in a translation.
const holes = (text) => (text.match(/\{\w+\}/g) ?? []).sort().join(), lost = [...Object.entries(second), ...Object.entries(more), ...Object.entries(fr).map(([key, one]) => [key, [one]])].filter(([key, row]) => row.some((text) => holes(text) !== holes(key))).map(([key]) => key);
const used = new Set();
for (const file of ["app", "components", "lib"].flatMap(walk)) {
  if (/i18n|demo|settings-rules/.test(file)) continue;
  const text = readFileSync(file, "utf8");
  // Every string inside the brackets of t(…), then the word lists.
  for (let at = text.search(/\bt\(/); at >= 0;) { let depth = 0, end = at + 1; for (; end < text.length; end++) { if (text[end] === "(") depth++; if (text[end] === ")" && --depth === 0) break; } const inner = text.slice(at + 2, end).split(/,\s*\{ (?=\w+[:,])(?!system|yes|full|light)/)[0]; for (const m of inner.matchAll(/"((?:[^"\\]|\\.)*)"/g)) used.add(JSON.parse(`"${m[1]}"`)); const next = text.slice(at + 2).search(/\bt\(/); at = next < 0 ? -1 : at + 2 + next; }
  if (/places|settings-words|files\.ts|settings[\\/]index/.test(file)) for (const m of text.matchAll(/(?:: |\[|, )"([A-Z][^"\\]*)"/g)) used.add(m[1]);
  for (const m of text.matchAll(/(?:const (?:CATEGORIES|fieldNames|blockNames)[^=]*= )(\{.*?\})/g)) for (const v of m[1].matchAll(/: "([^"]+)"/g)) used.add(v[1]);
  for (const m of text.matchAll(/\["([A-Z][\w ]+)", (?:-?totals|\()/g)) used.add(m[1]);
}
const missing = [...used].filter((key) => !known.has(key) && /[A-Za-z]/.test(key) && !["tabs", "StarFlow", "Sheet Sync", "CleanDrop", "ChatGPT", "Claude", "Ka-ching", "Aurora", "Pulse", "Glass", "Drop", "Beam"].includes(key)).sort();
if (missing.length || lost.length) { console.error([...missing.map((key) => `no translation: ${key}`), ...lost.map((key) => `a value is lost: ${key}`)].join("\n")); process.exit(1); }
console.log(`${used.size} texts, five translations each.`);
