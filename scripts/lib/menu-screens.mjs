// Screens and controls that live in the MENU (the avatar button at the top left), not on the
// bottom bar. Profile left the bar when the Menu arrived and came back as its right-most tab on
// 2026-10-24; walks still open it from the Menu's "You" card, which leads to the same screen. The footer link strip (Settings, Feedback,
// Privacy, Rate app, About us, How ClimbMatch works) moved into the Menu at the same time. Since the
// 2026-12-02 Menu redesign its rows are Settings, Your conditions, How your data is used, How ClimbMatch
// works, Send feedback and About us, and its tiles only reach screens the bar does not (Friends, Requests, Groups...).
//
// A walk that taps a bar label by its text finds nothing named "Profile" any more, so every
// walk routes those labels through here instead -- one implementation, so the walks cannot
// drift on how the Menu is opened.

// label a walk asks for -> accessible-name prefix of the control inside the Menu.
// Groups on 2026-10-14: a NAV screen marked `bar:false`, opened by the Menu's
// "Groups" tile. A tile carries no aria-label, so its name is its text.
// Crews and Find on 2026-12-02: Partners left the bar and became the Crews tab's FIND view
// ("discover", bar:false). The bar's Crews button opens Mine for an account with a crew and Find
// for one without, so a walk that tapped it would capture whichever the ACCOUNT decides -- and a
// zero-state walk would capture Find twice. Both labels go bar first, then the view switch, so
// "Crews" is always Mine and "Find" always Find. Not the Menu, but the same one door every walk uses.
export const MENU_SCREENS = { Profile: "Your profile", Groups: "Groups", Crews: { crewsView: "Mine" }, Find: { crewsView: "Find" } };
// label -> the bar tab that leads to the same screen, for a visitor whose Menu has no such card.
const BAR_FALLBACK = { Profile: "Profile" };

async function openMenu(page) {
  const ok = await page.evaluate(() => {
    const b = document.querySelector('[role="banner"] button[aria-label^="Menu"]');
    if (!b) return false;
    b.click();
    return true;
  });
  if (ok) await page.waitForTimeout(400);
  return ok;
}

// Open a SCREEN that is reached from the Menu (e.g. "Profile"). false when the label is not a
// menu screen, or the Menu / its card is not on the page.
export async function openFromMenu(page, label, settleMs = 1600) {
  const card = MENU_SCREENS[label];
  if (!card) return false;
  if (typeof card === "object" && card.crewsView) return openCrewsView(page, card.crewsView, settleMs);
  if (!(await openMenu(page))) return false;
  const ok = await page.evaluate((c) => {
    const b = [...document.querySelectorAll('[role="dialog"][aria-label="Menu"] button')]
      .find((e) => (e.getAttribute("aria-label") || (e.innerText || "").trim().split("\n")[0].trim()).startsWith(c));
    if (!b) return false;
    b.click();
    return true;
  }, card);
  if (ok) { await page.waitForTimeout(settleMs); return true; }
  // A GUEST has no "Your profile" card: the Menu's You card asks them to sign in instead. The
  // screen is still there, on the bar's own tab (back since 2026-10-24), so a walk of a
  // deployment entered through "View as guest" takes that. Close the Menu first: it is a
  // dialog over the bar.
  if (!BAR_FALLBACK[label]) return false;
  await page.keyboard.press("Escape").catch(() => {});
  await page.waitForTimeout(300);
  // Already on the screen, on another of its tabs: the screen's own tab strip is the way back to
  // its first tab (the bar tab leaves the open sub-tab where it is).
  const viaBar = await page.evaluate((name) => {
    const own = [...document.querySelectorAll('[role="main"] button,[role="main"] [role="tab"]')].find((e) => (e.textContent || "").trim() === name);
    const t = own || document.querySelector('[aria-label="Primary"] button[aria-label="' + name + '"]');
    if (!t) return false;
    t.click();
    return true;
  }, BAR_FALLBACK[label]);
  if (viaBar) await page.waitForTimeout(settleMs);
  return viaBar;
}

// The Crews tab's two views: tap the bar's Crews, then the Mine · Find switch (role="group"
// "Crews view", src/components/CrewsViewSwitch.tsx). false when either is not on the page.
export async function openCrewsView(page, view, settleMs = 1600) {
  const onBar = await page.evaluate(() => {
    const b = document.querySelector('[aria-label="Primary"] button[aria-label="Crews"]');
    if (!b) return false;
    b.click();
    return true;
  });
  if (!onBar) return false;
  // Wait for the switch itself, not a fixed delay: a slow box renders the tab late (review of #4190).
  await page.waitForSelector('[role="group"][aria-label="Crews view"]', { timeout: 20000 }).catch(() => {});
  const ok = await page.evaluate((v) => {
    const b = [...document.querySelectorAll('[role="group"][aria-label="Crews view"] button')].find((e) => (e.textContent || "").trim() === v);
    if (!b) return false;
    b.click();
    return true;
  }, view);
  if (ok) await page.waitForTimeout(settleMs);
  return ok;
}

// Tap a Menu ROW or TILE by its visible text (e.g. "Settings"). Closes nothing on failure:
// a walk that gets false should report the control as missing.
export async function tapMenuItem(page, text, settleMs = 1200) {
  if (!(await openMenu(page))) return false;
  const ok = await page.evaluate((t) => {
    const b = [...document.querySelectorAll('[role="dialog"][aria-label="Menu"] button')]
      .find((e) => { const f = (e.innerText || "").trim().split("\n")[0].trim(); return f === t || f.startsWith(t + " ·"); }); // a row ends in a "›" line; a tile may carry a count ("Crews · 3"); a corner badge comes after the label, so it is never the first line
    if (!b) return false;
    b.click();
    return true;
  }, text);
  if (ok) await page.waitForTimeout(settleMs);
  return ok;
}
