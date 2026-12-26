-- Batch 611 (pass 9, 2026-12-09)
-- Routes: Mount Steel (Standard Scramble); Mount Stuart (Direct North Ridge, Girth Pillar,
-- Gorillas in the Mist, Ice Cliff Glacier, North Ridge (Complete), Stuart Glacier Couloir,
-- Stuart Range Traverse).

-- wa_mount_stuart_direct_north_ridge: top-level lat/lng (47.81595, -122.37455) still places
-- this route in the lowlands near North Bend/Snoqualmie, ~25-30 miles from Mount Stuart's
-- actual summit -- not the Stuart Range. This was already identified and proposed in
-- audits/sql/2026-11-12-batch-526.sql (pass 8); the live database still carries the bad
-- value, so the fix below is unchanged and simply re-submitted since it has not yet been
-- applied. The row's own parent area (wa_mount_stuart) carries the correct summit coordinate
-- (47.475118, -120.903144), matching Wikipedia (47°28'30"N 120°54'11"W) and TopoQuest exactly,
-- and this row's own itinerary text independently states "the 9,415 ft summit" -- consistent
-- with the area's coordinate/elevation, not the row's own stored lat/lng.
UPDATE routes SET lat = 47.475118, lng = -120.903144
WHERE id = 'wa_mount_stuart_direct_north_ridge' AND lat = 47.81595 AND lng = -122.37455;
