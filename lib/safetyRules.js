// HOW A SAFETY REPORT IS DECIDED: the written policy the App Store and Google Play reviewers expect a developer to
// follow (docs/APP-STORE-READINESS-AUDIT.md). ONE copy: the Review desk prints it under "How to decide"
// (review/SafetySection.jsx) and the AI that suggests a decision is given the same words (scripts/lib/safety-ai.mjs),
// so what it advises and what the owner is told to do cannot drift apart.
export const SAFETY_RULES = [
  ["Every report: within 24 hours", "Open it, read what the server copied, decide, and press one of the buttons. If you need longer, press “I’m looking at this” so the reporter sees it is being handled. Severe reasons are listed first, whatever their age."],
  ["The AI’s suggestion", "Each report shows what the AI would do and why. It read only the reason, the reporter’s note and the copied text: not who wrote it or who reported it, no images, nothing that was not reported. It is advice. It can be wrong, and it hears one side. You decide, and nothing happens until you press a button."],
  ["A child at risk, or sexual content involving a minor", "Do not download, screenshot, forward or re-share it. Remove it, ban the account with “also remove everything they posted”, and report it to the NCMEC CyberTipline (report.cybertip.org) the same day; US law requires it once you know. Keep the report row: it is the record. Never send such an image to any AI tool."],
  ["How to weigh any report", "Three things decide how far to go: what the person meant, what surrounds the message, and how much harm it can do. A report is one side; when the text does not settle it, ask before the step you cannot undo, and take the one you can undo meanwhile (hide, or suspend). Judge the reported text, not the reason picked: a wrong reason on a real problem is still a real problem, and a report of a harmless message is closed even if it was filed in anger. When two people report each other, decide each on its own words."],
  ["Threats, violence, or someone in danger", "If anyone may be in immediate danger, call 911 (or the local emergency number) first. Remove the content and ban or suspend. A threat with a condition (“or else”), a weapon, a place or a time is a threat even when it says it is a joke. Plain exaggeration between partners who are still making plans together is not: keep it. An overdue party is an emergency, not a moderation matter: call search and rescue. Note what you did in the decision note."],
  ["Following, watching, turning up", "Someone who shows they know where a person lives, parks, trains or climbs, or that they waited for them, is treated as a threat: remove, suspend or ban, and tell the person it happened to that they can go to the police."],
  ["Someone who may harm themselves", "Call 911 (or the local emergency number) first and tell them what you know. This is a person in crisis, not a rule break: do not suspend or ban, and do not cut them off from the friends trying to reach them. Hide the message only if it should not stay in front of others."],
  ["Harassment, hate, sexual content between adults, doxxing (private information)", "Remove the content. Abuse aimed at a person, hate against a group, or contact that carried on after being told to stop or blocked (here or anywhere else): first time suspend 7 days; again, or severe, ban. Severe means a home address or workplace published, a call for others to go after someone, or a new account made to get round a block or a ban. One mild, rude remark: remove it if it demeans the person, and no account action. A private chat posted to mock its writer comes down; one posted to warn others about a threat is hidden while you look into the threat, and its poster is not punished."],
  ["Spam, scams, fake profiles, impersonation", "Asking for money up front, gift cards, card numbers or login codes, or posing as ClimbMatch: ban and remove everything they posted. A real person impersonated: confirm the reporter is that person first (suspend meanwhile), then clear the profile and ban. Advertising that is honest is not a scam: an unasked-for advert sent to many people is removed, and suspended if it repeats; a member mentioning their own trade in a relevant thread, or selling used gear to be paid on inspection, is kept."],
  ["Dangerous or false safety information, wrong photos", "Remove it, or keep it up if it is a fair disagreement about conditions or a grade. Usually no account action. Advice that could get a beginner killed comes down at once. Urging people into a closed area or across posted private land is removed. Selling stolen gear or drugs: hide or remove, and tell the reporter the police are the ones who can act."],
  ["Something that happened in person", "Unsafe belaying, a dropped partner, theft, driving drunk, being left behind: you have one person’s word and cannot prove it. Ask the other side first. Suspend meanwhile only when others may be at risk soon (they are about to climb or drive with new people) or several reports say the same about one climber; something already over, with nobody hurt, is recorded and asked about, not suspended. You do not need to prove a crime, and violence or theft is for the police. A no-show, a cancelled plan or a money quarrel is not a rule break."],
  ["Not a rule break", "Keep it up / Dismiss. Swearing at nobody, a poor joke, politics, faith, a blunt opinion about bolting or a grade. The reporter can still block the person; blocking is theirs to choose."],
  ["Appeals", "Read the appeal and what was done. Reverse if the decision was wrong or too harsh, otherwise keep it. Add a note; it is kept with the decision."],
  ["What the reporter sees", "That ClimbMatch Safety reviewed it (“Closed”), never what was decided about someone else."],
];

// SAVED REPLIES: what the person is shown when their account is suspended or banned (they can appeal). One tap fills the
// box on the desk; the owner can still edit it. Plain, says what the rule is, never names or quotes the reporter.
export const SAFETY_REPLIES = [
  ["Harassment", "Messages or posts aimed at another climber that broke the Community Guidelines on harassment. Contact that carries on after someone asks you to stop is not allowed."],
  ["Threats", "A threat of violence or intimidation toward another climber. This is not allowed on ClimbMatch in any form, including as a joke."],
  ["Hate", "Content that attacks or excludes people for who they are. This breaks the Community Guidelines."],
  ["Private information", "Sharing another person’s private information, such as where they live or work, without their agreement."],
  ["Scam or fake", "Asking other climbers for money, codes or card details, or pretending to be someone you are not."],
  ["Spam", "Sending unasked-for advertising to other climbers."],
  ["Unsafe in person", "Reports from climbing partners about conduct that put others at risk. We are looking into it and may ask for your account of what happened."],
  ["Safety information", "Posting safety information that could get someone hurt after being asked to correct it."],
];

// WHAT IS NEVER SENT TO THE AI: a report that is, or may be, about a child or about sexual content (the rule above).
// One test for the script that sends reports and the desk that says "not sent" on the card.
// Broad on purpose: a false match costs nothing (the owner reads that report unaided, as before).
// Whole words only (first draft matched "kidding", "song", "boyfriend", "explicitly": 2026-12-26). "minor" counts as a
// person ("a minor", "minors"), not as an adjective ("a minor injury", "minor rockfall"). An adult called a girl or a
// boy is not a child; "little / young / school girl" is.
const NEVER = /\b(?:child|children|childs|kid|kids|minors|underage|under[- ]?age|teen|teens|teenager|teenagers|teenaged?|juvenile|juveniles|youth|youths|(?:little|young|school) ?(?:girl|boy|girls|boys)|(?:high|middle|grade|elementary|primary|secondary) ?school(?:er|ers)?|daughter|daughters|son|sons|stepson|stepdaughter|niece|nephew|grandson|granddaughter|csam|cp|grooming|groomed|sexual|sexually|sex|sexting|nude|nudes|naked|porn|porno|pornography|explicit (?:photo|pic|picture|image|video|content|message)s?|rape|raped|rapist|molest|molested|molesting|pedo|p3do|pedophile|paedophile)\b|\b(?:a|is|as|was|still|be|being|are)\s+(?:a\s+)?minor\b(?!\s+(?:injur|issue|problem|detail|thing|point|fall|scrape|cut|sprain|rockfall|mistake|error|disagree|quarrel|incident|dispute|delay|tear|slip|whip|concern|annoyance|setback|bruise|scuff|damage)\w*)/i;
// An AGE under 18, however it is written ("she is 15", "a 16-year-old", "aged 14", "I'm 17"). First run of the
// examples, 2026-12-26: "She told me she is 15" carried none of the words above and would have been sent. A climbing
// grade or a measure is not an age ("the route is 5.10", "is 15 m", "is 12 pitches").
const NOT_AGE = "(?!\\s*(?:m|ft|feet|foot|meters?|metres?|min|mins|minutes?|hours?|hrs?|km|mi|miles?|pitch|pitches|bolts?|lbs?|kg|cams?|draws?|days?|weeks?|months?|people|climbers|of us|am|pm|a\\.m|p\\.m)\\b|\\s*[%$:.]?\\d|\\s*[%$])";
const AGE = new RegExp("\\b(?:is|am|was|i'?m|he'?s|she'?s|they'?re|turning|turned|aged?|only|just)\\s+(?:1[0-7]|[5-9])\\b" + NOT_AGE + "|\\b(?:1[0-7]|[5-9])[- ]?(?:years?[- ]?old|yrs?[- ]?old|yo|y\\/o)\\b", "i");
export function neverSend(r) {
  const t = [r.reason, r.detail, r.snapshot].filter(Boolean).join(" \n ");
  return NEVER.test(t) || AGE.test(t);
}
