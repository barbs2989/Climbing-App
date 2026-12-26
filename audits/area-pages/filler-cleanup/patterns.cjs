// What must not be left in an area description after the cleanup.
module.exports = [
  /\bnot (recorded|specified|listed|documented|available|on file|known|given|provided|noted)\b|\bunrecorded\b/i,
  /this profile|in this (entry|record|listing)|\bour (catalog|listing|listings|database|records)\b|\bcatalog(u)?ed\b|\b(recorded|listed) (sport |trad |boulder |ice |mixed |top-?rope )?(routes?|problems?|climbs?|lines?)\b/i,
  /verify access|check local conditions|use established (paths|trails)|assess protect|established access|check current (access|conditions)/i,
  /is listed for parking|is the listed (access|parking)|listed access point|listed (as the )?(parking|trailhead)/i,
  /mountain ?project|summitpost|peakbagger(?!s)|wikipedia|thecrag|openbeta|https?:|www\./i,
];
