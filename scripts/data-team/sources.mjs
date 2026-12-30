// WHO PUBLISHED A PAGE: the registry (sources.json) read as functions.
//
// Two URLs are ONE source when their `group` is the same. The base rule is publisherOf() in
// scripts/lib/research-ledger.mjs (the rule enrich:apply enforces); the registry adds what a hostname cannot say:
// whether the publisher is an official land manager, whether a script can read it, and what is never taken from it.
// A site not in the registry is allowed and becomes its own group.
import fs from "node:fs";
import { publisherOf } from "../lib/research-ledger.mjs";

export const REGISTRY = JSON.parse(fs.readFileSync(new URL("./sources.json", import.meta.url), "utf8")).publishers;
const BY_DOMAIN = new Map();
for (const p of REGISTRY) for (const d of p.domains) BY_DOMAIN.set(d, p);
export const publisherById = (id) => REGISTRY.find((p) => p.id === id) || null;

// A government host with no registry entry is still official (a county sheriff, a state park). The climber-flag
// checker draws the same line (.gov / .us / .gc.ca): .claude/workflows/review-flags-nightly.js.
const OFFICIAL_HOST = [/\.(gov|mil)$/, /\.gc\.ca$/, /\.gov\.[a-z]{2}\.ca$/, /\.gouv\.qc\.ca$/, /\.[a-z]{2}\.us$/, /^(alberta|ontario|yukon)\.ca$/];

export function hostOf(url) { try { return new URL(url).hostname.toLowerCase().replace(/^www\./, ""); } catch { return ""; } }

/** @returns {{ id: string, name: string, group: string, official: boolean, read: string, never: string[], known: boolean }|null} */
export function lookup(url) {
  const host = hostOf(url);
  if (!host) return null;
  const parts = host.split(".");
  for (let i = 0; i < parts.length - 1; i++) {
    const p = BY_DOMAIN.get(parts.slice(i).join("."));
    if (p) return { id: p.id, name: p.name, group: p.group, official: !!p.official, read: p.read, never: p.never || [], known: true };
  }
  const base = publisherOf({ url }) || host;
  return { id: base, name: base, group: base, official: OFFICIAL_HOST.some((re) => re.test(host)), read: "fetch", never: [], known: false };
}

/** Problems in the registry (selftest). */
export function registryErrors() {
  const e = [], ids = new Set(), domains = new Set();
  for (const p of REGISTRY) {
    if (!p.id || !p.name || !p.group) e.push(`${p.id || "(no id)"}: needs id, name and group`);
    if (ids.has(p.id)) e.push(`${p.id}: listed twice`);
    ids.add(p.id);
    if (!["fetch", "browser", "paywall"].includes(p.read)) e.push(`${p.id}: read must be fetch, browser or paywall`);
    for (const d of p.domains || []) { if (domains.has(d)) e.push(`${d}: claimed by two publishers`); domains.add(d); }
    // The rule enrich:apply enforces must not see two groups where the registry sees one publisher.
    const bases = new Set((p.domains || []).map((d) => publisherOf({ url: "https://" + d + "/" })));
    if (p.group === "mountainproject" && (bases.size !== 1 || !bases.has("mountainproject.com"))) e.push(`${p.id}: every domain must resolve to mountainproject.com in research-ledger.mjs`);
  }
  return e;
}
