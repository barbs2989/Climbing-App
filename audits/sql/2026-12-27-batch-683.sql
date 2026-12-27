-- wa_lake_mountain_pasayten_scramble: the approach text opens "Lake Mountain (8,377')" but the
-- row's own high_point_ft column stores 8371. These are two fields describing the same single
-- fact (the peak's elevation) and they disagree by 6 ft within the same row -- a transcription
-- slip, not a sourcing question. (External sources themselves disagree -- SummitPost gives 8,371
-- ft while TopoZone/TopoQuest give 8,284 ft -- so this fix does not resolve which external figure
-- is truest; it only makes the row internally consistent with its own already-stored
-- high_point_ft, which matches the SummitPost figure.)
UPDATE routes
SET approach = replace(approach, 'Lake Mountain (8,377'')', 'Lake Mountain (8,371'')')
WHERE id = 'wa_lake_mountain_pasayten_scramble'
  AND approach LIKE 'Lake Mountain (8,377'')%';
