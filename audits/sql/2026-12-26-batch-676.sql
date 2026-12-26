-- wa_half_moon_uncle_wehrly_s_toupee: stored fa names "Chris Mutzel, Jimmy Voorhis, 2017" as the
-- first-ascent party, but no source found mentions a "Jimmy Voorhis" on this route at all. The
-- AAC's own 2018 report on the climb (written by Mutzel) and independent trip-report coverage
-- both name the second climber as Eric Wehrly -- which is also who the route's name refers to
-- ("Uncle Wehrly's Toupee" jokes about Wehrly's hair at age 50). Corrected to match both sources.
UPDATE routes SET fa = 'Chris Mutzel, Eric Wehrly, 2017'
WHERE id = 'wa_half_moon_uncle_wehrly_s_toupee' AND fa = 'Chris Mutzel, Jimmy Voorhis, 2017';
