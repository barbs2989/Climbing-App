-- wa_monte_cristo_peak_standard_route_variation_1: the fa column credits "James K.
-- Keyes, W. Zerum, 1923". Wikipedia's Monte Cristo Peak article (citing Fred Beckey's
-- Cascade Alpine Guide) gives the first ascensionist's middle initial as "M.", not "K.":
-- James M. Keyes and W. Zerum, 1923. This row's sibling route on the same peak,
-- wa_monte_cristo_peak_scramble, already stores the correct "James M. Keyes" for the
-- same 1923 first ascent, so the two rows disagree with each other as well as with the
-- cited source. Fixing the initial rather than flagging, since it is a single-character
-- typo corroborated by a second row on the same peak.
UPDATE routes
SET fa = 'James M. Keyes, W. Zerum, 1923'
WHERE id = 'wa_monte_cristo_peak_standard_route_variation_1'
  AND fa = 'James K. Keyes, W. Zerum, 1923';

-- wa_monte_cristo_peak_standard_route_variation_2: same misattributed middle initial,
-- same fix, same source (Wikipedia / Beckey's Cascade Alpine Guide) and same sibling
-- row corroborating "James M. Keyes" as the correct form.
UPDATE routes
SET fa = 'James M. Keyes, W. Zerum, 1923'
WHERE id = 'wa_monte_cristo_peak_standard_route_variation_2'
  AND fa = 'James K. Keyes, W. Zerum, 1923';
