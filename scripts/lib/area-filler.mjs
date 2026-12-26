// FILLER in an area description: a sentence about what is NOT known, stock advice that fits any
// crag, talk about our own data ("listed", "recorded", "this profile"), or a website named as the
// source. None of it tells a climber anything, and a page whose only text is filler is not a page
// worth a search result (scripts/build-area-pages.mjs leaves such text off the website's area pages).
// The same list drove the 2026-12 cleanup in audits/area-pages/filler-cleanup/ (patterns.cjs there
// is the copy that cleanup's CommonJS tools read; keep the two in step).
export const FILLER = [
  /\bnot (recorded|specified|listed|documented|available|on file|known|given|provided|noted)\b|\bunrecorded\b/i,
  /this profile|in this (entry|record|listing)|\bour (catalog|listing|listings|database|records)\b|\bcatalog(u)?ed\b|\b(recorded|listed) (sport |trad |boulder |ice |mixed |top-?rope )?(routes?|problems?|climbs?|lines?)\b/i,
  /verify access|check local conditions|use established (paths|trails)|assess protect|established access|check current (access|conditions)/i,
  /is listed for parking|is the listed (access|parking)|listed access point|listed (as the )?(parking|trailhead)/i,
  /mountain ?project|summitpost|peakbagger(?!s)|wikipedia|thecrag|openbeta|https?:|www\./i,
];
export const hasFiller = (text) => !!text && FILLER.some((p) => p.test(text));
