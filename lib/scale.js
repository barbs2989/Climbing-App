// THE APP'S TYPE AND CORNER SCALE (owner, 2026-12-02: "make it not look like AI slop").
//
// A screen drawn by picking a size per element ends up with ten font sizes, half of them
// fractional (11.5, 12.5, 13.5, 14.5), and seven corner radii -- one of the plainest signs of a
// generated UI. Home is drawn from these two scales now; other screens move onto them one at a
// time, in the tab-by-tab restyle the owner is reviewing with mock-ups.
//
// Headings keep their own sizes: the condensed section heading (18px, FONT_DISPLAY) and the
// greeting. A circle stays "50%".
//
// RADIUS is the app's corner scale (#4150, docs/features/app-shell-and-layout.md): 4 for a stamp
// or badge, 8 for a control (a button, a field), 12 for a surface (a card, a panel). Spacing is
// 4, 8, 12, 16, 24, written as plain numbers.
export const TYPE = { xs: 11, sm: 12, md: 13, base: 14, lg: 18 };
export const RADIUS = { sm: 4, md: 8, lg: 12 };
