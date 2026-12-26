-- WA alpine/mountaineering audit — batch 669 (pass 10)
-- Reviewed 2026-12-26. Cross-checked against Mountain Project, the American
-- Alpine Club publications archive (AAJ accident reports), the Mountaineers
-- safety-report archive, NPS news releases, Wikipedia and trip reports via
-- web search (mountainproject.com, summitpost.org and cascadeclimbers.com
-- remain DNS-blocked from this session for direct fetch; see
-- audits/wa-alpine-audit-log.md for the full summary). Proposed fix for a
-- human to review and run — not yet applied.

-- wa_forbidden_peak_east_ridge (East Ridge Direct): the row's own
-- data_quality.gaps[0] claims "this entry is very likely the same route as
-- wa_east_ridge_direct under a different record ... should probably be
-- reconciled/deduplicated." Checked directly against the live routes table:
-- no route id "wa_east_ridge_direct" exists anywhere in the catalog. The only
-- other route anywhere named exactly "East Ridge Direct" is
-- co_east_ridge_direct, on Mt. Bancroft in Colorado — an unrelated peak in a
-- different state, not a duplicate of this Forbidden Peak record. The stale
-- claim is corrected in place rather than left to mislead a future
-- route-identity pass into hunting for a non-existent duplicate.
update routes
set data_quality = jsonb_set(
  jsonb_set(
    data_quality,
    '{gaps,0}',
    to_jsonb(
      'Every current source (Mountain Project, The Mountaineers, SummitPost, multiple trip reports) documents this line as ''East Ridge Direct,'' rated 5.7-5.8 — no separate, easier ''East Ridge'' (non-direct) named route on Forbidden could be verified. Checked 2026-12-26 against the live catalog: the only other route anywhere named exactly ''East Ridge Direct'' is co_east_ridge_direct on Mt. Bancroft, Colorado — an unrelated peak, not a duplicate of this row. No reconciliation needed.'::text
    )
  ),
  '{lastVerified}',
  to_jsonb('2026-12-26'::text)
)
where id = 'wa_forbidden_peak_east_ridge';

-- verify: gaps[0] should no longer mention "reconciled/deduplicated", and
-- lastVerified should read 2026-12-26
select id, data_quality->'gaps'->0 as gap0, data_quality->'lastVerified' as last_verified
from routes where id = 'wa_forbidden_peak_east_ridge';
