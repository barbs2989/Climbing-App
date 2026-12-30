// lib/crewSpots.js — what an organizer reads beside every way to invite (0703, owner 2026-12-30): a crew may invite
// more climbers than it has spots. The first to say yes are in; when it is full the other invites close.
export function spotsLeftText(n) { return n + (n === 1 ? " spot left" : " spots left"); }
export function crewSpotsLine(n) {
  return spotsLeftText(n) + ". You can invite more climbers than that: the first to say yes " + (n === 1 ? "is" : "are") + " in, and the other invites close when the crew is full.";
}
