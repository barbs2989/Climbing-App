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
//
// THE WHOLE APP IS ON THESE SCALES since 2026-12-25 (owner: "every page uses the exact same color
// palette, font sizes, button styles, and card spacing"), and check:design-scales fails the build
// on a value that is off them:
//   text     10 (a badge or chart label) 11 12 13 14, 16 (a field, a row's title), 18 (a heading).
//            19px and up is display type: a screen title, a big number, the wordmark.
//   corners  4 stamp, 8 control, 12 card, 16 pop-up or sheet, 20 chip (a full pill at 40px tall).
//   spacing  4 8 12 16 24, for padding, margin and gap alike.
export const TYPE = { micro: 10, xs: 11, sm: 12, md: 13, base: 14, title: 16, lg: 18 };
export const RADIUS = { sm: 4, md: 8, lg: 12, sheet: 16, chip: 20 };
