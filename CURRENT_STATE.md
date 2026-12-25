# ClimbMatch — current state

What each area of the app does **now**, where its code lives, and what changed recently.
Architecture, commands and working rules are in [CLAUDE.md](CLAUDE.md); this file does not repeat them.

## Area docs

Each doc covers: what the area does today · how it works (data flow) · files and key symbols ·
database tables · connections to other areas · the guards that protect it · known gaps.

| Area | Doc | Covers |
|---|---|---|
| Partners | [docs/features/partners.md](docs/features/partners.md) | Discover tab: partner search (zip + radius), filters, availability, match %, crews/guides modes |
| Conditions | [docs/features/conditions.md](docs/features/conditions.md) | Route page "Conditions" tab: crag score, alpine flags + start time, "Your conditions" |
| Route page | [docs/features/route-page.md](docs/features/route-page.md) | `RouteDetail.jsx`: loading a route, sub-tabs, stars/ratings, crowd counts, contributions, photos, Planner |
| Maps & area browser | [docs/features/maps-and-area-browser.md](docs/features/maps-and-area-browser.md) | Climbs tab: area tree, area map, place search, filters, search normalisation, route map |
| Profile & settings | [docs/features/profile-and-settings.md](docs/features/profile-and-settings.md) | Profile, résumé, verification, photos, units/date/visibility/notification settings |
| Route quality control | [docs/features/route-quality-control.md](docs/features/route-quality-control.md) | Held edits and owner review, per-field confidence and locks, strikes and contribution standing, flags, notices |
| Logbook, crews & Home | [docs/features/logbook-crews-home.md](docs/features/logbook-crews-home.md) | Objectives, logged climbs, crews and their Ready state, messaging, the Home dashboard |
| App shell & layout | [docs/features/app-shell-and-layout.md](docs/features/app-shell-and-layout.md) | The app column, the primary nav (bottom bar on phones, left sidebar on desktop), the boot placeholder |
| Groups | [docs/features/groups.md](docs/features/groups.md) | Groups screen: who may change privacy and host events, Discover search, explore by state |
| Ranks | [docs/features/ranks.md](docs/features/ranks.md) | Leaderboards tab: scopes, climbing types, boards, how each metric is scored (`leaderboard()`), the table, your standing |
| Phone notifications | [docs/features/notifications-push.md](docs/features/notifications-push.md) | Web Push while the app is closed (0562): which events push, the ask, the per-device switch, the allow-list rollout, `send-push` |

Not yet documented here (add a doc when you next work in one): moderation/safety,
the catalog import pipeline (see [docs/BACKEND.md](docs/BACKEND.md)).

## Recent changes
- **Challenges: sort and show** (owner note, 2026-12-25: "review the whole challenges page ... with sorting and viewing"): the open challenge list sorts *By group*, *Closest to done* or by name and shows *All · In progress · Not started · Done*; the lists browser sorts by type, progress or name; earned badges are newest first and the ones to go nearest first. `src/components/YearChallenges.tsx`, `src/components/Challenges.tsx`.
- **Availability has room above it on another climber’s profile** (owner note, 2026-12-25): the Availability heading sat right against the *Speed compatibility* box; that box now keeps the same gap below it as every other Overview section. `src/components/FullProfile.tsx`.
