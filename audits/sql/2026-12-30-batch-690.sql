-- wa_mount_adams_mazama_glacier_headwall: descent_text held generic placeholder text
-- ("Use established anchors or descent paths; verify hardware and rope length before
-- lowering or rappelling") -- sport-climbing/rappel-anchor language that does not
-- describe this route at all and contradicts the row's own, more specific "descent"
-- and "bail" fields, which both describe a non-technical glacier walk-down reversal
-- of the ascent (no rappelling on the standard line; the optional steep exit variation
-- near the top is the only part a party might need to downclimb or rope down).
-- Replaced with wording consistent with those already-stored fields, in the app's own
-- words, rather than the mismatched boilerplate.
UPDATE routes
SET descent_text = 'Reverse the ascent line down the glacier past Sunrise Camp to Bird Creek Meadows -- a walk-down, not a rappel descent, on the standard line. The optional steep exit variation near the top is the exception: a party that climbed it, rather than the easier 25-30 degree alternative, should be ready to downclimb or rope it down.'
WHERE id = 'wa_mount_adams_mazama_glacier_headwall'
  AND descent_text = 'Use established anchors or descent paths; verify hardware and rope length before lowering or rappelling.';
