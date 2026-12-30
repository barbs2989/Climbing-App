-- wa_middle_peak_north_face: the fa column credits "Doug Klewin and Dan McNerthney in
-- December 1978 (climbing the entire route on snow and ice)". That climb is real, but
-- it belongs to a different, unrelated peak that happens to share the name "Middle
-- Peak": the AAC Publications report (authored by Klewin himself, titled "Middle Peak
-- of Mount Index, North Face") places it on Mount Index, a popular roadside peak near
-- the town of Index on US-2 (~47.78N, -121.58W). This row's own overview and location
-- columns describe a completely different, much more remote peak: the Gunsight Range's
-- Middle Peak in the Glacier Peak Wilderness, between the Chickamin and Blue glaciers,
-- reached by a two-day approach -- a classic same-name area/peak mixup (see
-- docs/codebase/route-identity.md). No source ties Klewin/McNerthney's 1978 climb, or
-- any other first ascent, to the Gunsight Range Middle Peak's north face, so this
-- clears the wrong attribution rather than substituting an unverified one.
UPDATE routes
SET fa = NULL
WHERE id = 'wa_middle_peak_north_face'
  AND fa = 'Doug Klewin and Dan McNerthney in December 1978 (climbing the entire route on snow and ice)';
