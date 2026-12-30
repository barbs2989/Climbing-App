-- wa_liberty_crack_free: the fa column dates the current free-variation FFA (Mikey
-- Schaefer, Shanjean Lee, Blake Herrington & Nathan Hadley) to 2016, but both Mountain
-- Project (posted by Hadley himself, one of the four climbers) and OpenBeta date that
-- same ascent to 2017. The row is also internally inconsistent: its own hazards column
-- already calls the bolted slab pitch "newer (2017)" for this exact free variation, and
-- the overview column hedges "(2016-2017)" rather than stating one year. Two independent
-- external sources agree on 2017, so this corrects the fa column to match them and the
-- route's own hazards column.
UPDATE routes
SET fa = replace(fa, 'Nathan Hadley, 2016', 'Nathan Hadley, 2017')
WHERE id = 'wa_liberty_crack_free'
  AND fa LIKE '%Nathan Hadley, 2016';
