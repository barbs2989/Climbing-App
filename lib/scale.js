// THE APP'S TYPE AND CORNER SCALE (owner, 2026-12-02: "make it not look like AI slop").
//
// A screen drawn by picking a size per element ends up with ten font sizes, half of them
// fractional (11.5, 12.5, 13.5, 14.5), and seven corner radii -- one of the plainest signs of a
// generated UI. Home is drawn from these two scales now; other screens move onto them one at a
// time, in the tab-by-tab restyle the owner is reviewing with mock-ups.
//
// Headings keep their own sizes: the condensed section heading (18px, FONT_DISPLAY) and the
// greeting. A circle stays "50%".
export const TYPE = { xs: 11, sm: 12, md: 13, base: 14, lg: 18 };
export const RADIUS = { sm: 6, md: 10 };
