-- 0675: the "restricted accounts cannot post" rule (0264) covers EDITS as well as new rows, and every table whose rows
-- reach other climbers.
--
-- A suspended or banned account may read and may take its own things down; it may not put anything new, or anything
-- changed, in front of another climber. 0264 wrote that for new rows on the content tables of the day. This adds the
-- same rule for updates on those tables, and both rules on the tables that came later or were left out.
--
-- `using (true) with check (...)`, as 0264 did for profiles: a refused edit is an ERROR the app shows. A failing USING
-- would instead match no row and answer "success, nothing changed".
--
-- Left out on purpose, each with its reason, in RESTRICTED_EXEMPT in scripts/check-rls.mjs: a climber's own private
-- settings, reports, blocks, emergency contact and read marks. DELETE is left alone everywhere (it only takes away).
-- Written out per table so check:rls reads every one. No write is refused to an account in good standing.

-- 1. Edits, on the tables that already refuse new rows.
drop policy if exists "restricted accounts cannot edit" on public.climb_logs;
create policy "restricted accounts cannot edit" on public.climb_logs as restrictive for update using (true) with check (public.is_active_user(auth.uid()));
drop policy if exists "restricted accounts cannot edit" on public.comments;
create policy "restricted accounts cannot edit" on public.comments as restrictive for update using (true) with check (public.is_active_user(auth.uid()));
drop policy if exists "restricted accounts cannot edit" on public.connections;
create policy "restricted accounts cannot edit" on public.connections as restrictive for update using (true) with check (public.is_active_user(auth.uid()));
drop policy if exists "restricted accounts cannot edit" on public.crew_float_filings;
create policy "restricted accounts cannot edit" on public.crew_float_filings as restrictive for update using (true) with check (public.is_active_user(auth.uid()));
drop policy if exists "restricted accounts cannot edit" on public.crew_members;
create policy "restricted accounts cannot edit" on public.crew_members as restrictive for update using (true) with check (public.is_active_user(auth.uid()));
drop policy if exists "restricted accounts cannot edit" on public.crew_rides;
create policy "restricted accounts cannot edit" on public.crew_rides as restrictive for update using (true) with check (public.is_active_user(auth.uid()));
drop policy if exists "restricted accounts cannot edit" on public.crews;
create policy "restricted accounts cannot edit" on public.crews as restrictive for update using (true) with check (public.is_active_user(auth.uid()));
drop policy if exists "restricted accounts cannot edit" on public.group_events;
create policy "restricted accounts cannot edit" on public.group_events as restrictive for update using (true) with check (public.is_active_user(auth.uid()));
drop policy if exists "restricted accounts cannot edit" on public.group_members;
create policy "restricted accounts cannot edit" on public.group_members as restrictive for update using (true) with check (public.is_active_user(auth.uid()));
drop policy if exists "restricted accounts cannot edit" on public.group_posts;
create policy "restricted accounts cannot edit" on public.group_posts as restrictive for update using (true) with check (public.is_active_user(auth.uid()));
drop policy if exists "restricted accounts cannot edit" on public.groups;
create policy "restricted accounts cannot edit" on public.groups as restrictive for update using (true) with check (public.is_active_user(auth.uid()));
drop policy if exists "restricted accounts cannot edit" on public.topos;
create policy "restricted accounts cannot edit" on public.topos as restrictive for update using (true) with check (public.is_active_user(auth.uid()));
drop policy if exists "restricted accounts cannot edit" on public.user_lists;
create policy "restricted accounts cannot edit" on public.user_lists as restrictive for update using (true) with check (public.is_active_user(auth.uid()));

-- 2. New rows and edits, on tables other climbers see: directly, or as a count, a match, an average or an alert.
drop policy if exists "restricted accounts cannot post" on public.climber_resumes;
create policy "restricted accounts cannot post" on public.climber_resumes as restrictive for insert with check (public.is_active_user(auth.uid()));
drop policy if exists "restricted accounts cannot edit" on public.climber_resumes;
create policy "restricted accounts cannot edit" on public.climber_resumes as restrictive for update using (true) with check (public.is_active_user(auth.uid()));
drop policy if exists "restricted accounts cannot post" on public.comment_reactions;
create policy "restricted accounts cannot post" on public.comment_reactions as restrictive for insert with check (public.is_active_user(auth.uid()));
drop policy if exists "restricted accounts cannot edit" on public.comment_reactions;
create policy "restricted accounts cannot edit" on public.comment_reactions as restrictive for update using (true) with check (public.is_active_user(auth.uid()));
drop policy if exists "restricted accounts cannot post" on public.group_post_reactions;
create policy "restricted accounts cannot post" on public.group_post_reactions as restrictive for insert with check (public.is_active_user(auth.uid()));
drop policy if exists "restricted accounts cannot edit" on public.group_post_reactions;
create policy "restricted accounts cannot edit" on public.group_post_reactions as restrictive for update using (true) with check (public.is_active_user(auth.uid()));
drop policy if exists "restricted accounts cannot post" on public.hazard_votes;
create policy "restricted accounts cannot post" on public.hazard_votes as restrictive for insert with check (public.is_active_user(auth.uid()));
drop policy if exists "restricted accounts cannot edit" on public.hazard_votes;
create policy "restricted accounts cannot edit" on public.hazard_votes as restrictive for update using (true) with check (public.is_active_user(auth.uid()));
drop policy if exists "restricted accounts cannot post" on public.objectives;
create policy "restricted accounts cannot post" on public.objectives as restrictive for insert with check (public.is_active_user(auth.uid()));
drop policy if exists "restricted accounts cannot edit" on public.objectives;
create policy "restricted accounts cannot edit" on public.objectives as restrictive for update using (true) with check (public.is_active_user(auth.uid()));
drop policy if exists "restricted accounts cannot post" on public.partner_areas;
create policy "restricted accounts cannot post" on public.partner_areas as restrictive for insert with check (public.is_active_user(auth.uid()));
drop policy if exists "restricted accounts cannot edit" on public.partner_areas;
create policy "restricted accounts cannot edit" on public.partner_areas as restrictive for update using (true) with check (public.is_active_user(auth.uid()));
drop policy if exists "restricted accounts cannot post" on public.route_difficulty_ratings;
create policy "restricted accounts cannot post" on public.route_difficulty_ratings as restrictive for insert with check (public.is_active_user(auth.uid()));
drop policy if exists "restricted accounts cannot edit" on public.route_difficulty_ratings;
create policy "restricted accounts cannot edit" on public.route_difficulty_ratings as restrictive for update using (true) with check (public.is_active_user(auth.uid()));
drop policy if exists "restricted accounts cannot post" on public.route_partner_listings;
create policy "restricted accounts cannot post" on public.route_partner_listings as restrictive for insert with check (public.is_active_user(auth.uid()));
drop policy if exists "restricted accounts cannot edit" on public.route_partner_listings;
create policy "restricted accounts cannot edit" on public.route_partner_listings as restrictive for update using (true) with check (public.is_active_user(auth.uid()));
drop policy if exists "restricted accounts cannot post" on public.route_ratings;
create policy "restricted accounts cannot post" on public.route_ratings as restrictive for insert with check (public.is_active_user(auth.uid()));
drop policy if exists "restricted accounts cannot edit" on public.route_ratings;
create policy "restricted accounts cannot edit" on public.route_ratings as restrictive for update using (true) with check (public.is_active_user(auth.uid()));
drop policy if exists "restricted accounts cannot post" on public.topo_lines;
create policy "restricted accounts cannot post" on public.topo_lines as restrictive for insert with check (public.is_active_user(auth.uid()));
drop policy if exists "restricted accounts cannot edit" on public.topo_lines;
create policy "restricted accounts cannot edit" on public.topo_lines as restrictive for update using (true) with check (public.is_active_user(auth.uid()));
drop policy if exists "restricted accounts cannot post" on public.verification_records;
create policy "restricted accounts cannot post" on public.verification_records as restrictive for insert with check (public.is_active_user(auth.uid()));
drop policy if exists "restricted accounts cannot edit" on public.verification_records;
create policy "restricted accounts cannot edit" on public.verification_records as restrictive for update using (true) with check (public.is_active_user(auth.uid()));
drop policy if exists "restricted accounts cannot post" on public.vouches;
create policy "restricted accounts cannot post" on public.vouches as restrictive for insert with check (public.is_active_user(auth.uid()));
drop policy if exists "restricted accounts cannot edit" on public.vouches;
create policy "restricted accounts cannot edit" on public.vouches as restrictive for update using (true) with check (public.is_active_user(auth.uid()));

-- 3. New rows only: these have no client edit at all.
drop policy if exists "restricted accounts cannot post" on public.crew_day_acks;
create policy "restricted accounts cannot post" on public.crew_day_acks as restrictive for insert with check (public.is_active_user(auth.uid()));
drop policy if exists "restricted accounts cannot post" on public.crew_email_invites;
create policy "restricted accounts cannot post" on public.crew_email_invites as restrictive for insert with check (public.is_active_user(auth.uid()));
drop policy if exists "restricted accounts cannot post" on public.group_event_invites;
create policy "restricted accounts cannot post" on public.group_event_invites as restrictive for insert with check (public.is_active_user(auth.uid()));
drop policy if exists "restricted accounts cannot post" on public.group_event_rsvps;
create policy "restricted accounts cannot post" on public.group_event_rsvps as restrictive for insert with check (public.is_active_user(auth.uid()));
drop policy if exists "restricted accounts cannot post" on public.kudos;
create policy "restricted accounts cannot post" on public.kudos as restrictive for insert with check (public.is_active_user(auth.uid()));

-- 4. A profile row is made by the sign-up trigger; a client insert (the "edit own profile" policy allows one) follows the
--    rule 0264 set for editing it.
drop policy if exists "restricted accounts cannot post" on public.profiles;
create policy "restricted accounts cannot post" on public.profiles as restrictive for insert with check (public.is_active_user(auth.uid()) or public.is_admin(auth.uid()));

-- 5. Uploads: a photo or video in a public bucket reaches others by its link before any row names it.
drop policy if exists "restricted accounts cannot upload" on storage.objects;
create policy "restricted accounts cannot upload" on storage.objects as restrictive for insert with check (public.is_active_user(auth.uid()));
drop policy if exists "restricted accounts cannot replace uploads" on storage.objects;
create policy "restricted accounts cannot replace uploads" on storage.objects as restrictive for update using (true) with check (public.is_active_user(auth.uid()));
