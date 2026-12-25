// lib/months.js — the month names, once. January is 0. These are the English names the app matches and stores
// ("Jun-Sep" windows, best months); a date a climber reads is formatted by core's dayText, in their own style.
export const MONTHS_LONG = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
export const MONTHS_SHORT = MONTHS_LONG.map((m) => m.slice(0, 3));
