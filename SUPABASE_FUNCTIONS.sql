-- SUPABASE_FUNCTIONS.sql
--
-- Every function and trigger live in the ClimbMatch Supabase project, one current copy each.
-- READ THIS to see what a function does today; supabase/migrations/ holds every past version.
--
-- GENERATED from the live database by scripts/gen-supabase-schema.mjs. Do not hand-edit, and do
-- not run it: to change a function write a migration, apply it, then `npm run gen:schema` and
-- commit the result in the same PR. The diff here is the lines that really changed.
--
-- "may call" lists every role holding EXECUTE besides the owner; `public` means everyone.
-- Functions that belong to an extension are left out.
--
-- Counts: 415 functions, 158 triggers.

-- ── Triggers ───────────────────────────────────────────────────────────────────
CREATE TRIGGER on_auth_user_created AFTER INSERT ON auth.users FOR EACH ROW EXECUTE FUNCTION handle_new_user();
CREATE TRIGGER on_auth_user_created_claim_invites AFTER INSERT ON auth.users FOR EACH ROW EXECUTE FUNCTION claim_crew_email_invites();
CREATE TRIGGER on_auth_user_created_stamp_policy AFTER INSERT ON auth.users FOR EACH ROW EXECUTE FUNCTION stamp_policy_acceptance();
CREATE TRIGGER trg_area_route_rollup_up AFTER INSERT OR DELETE OR UPDATE ON public.area_route_rollup FOR EACH ROW EXECUTE FUNCTION area_route_rollup_up();
CREATE TRIGGER trg_areas_cascade_path AFTER UPDATE OF path, parent_id, id ON public.areas FOR EACH ROW EXECUTE FUNCTION areas_cascade_path();
CREATE TRIGGER trg_areas_leaf_xor BEFORE INSERT OR UPDATE OF parent_id ON public.areas FOR EACH ROW EXECUTE FUNCTION areas_leaf_xor();
CREATE TRIGGER trg_areas_name_search BEFORE INSERT OR UPDATE OF name, name_search ON public.areas FOR EACH ROW EXECUTE FUNCTION set_name_search();
CREATE TRIGGER trg_areas_path_moves_rollup AFTER UPDATE OF path, parent_id, id ON public.areas FOR EACH ROW EXECUTE FUNCTION areas_path_moves_rollup();
CREATE TRIGGER trg_areas_set_path BEFORE INSERT OR UPDATE OF parent_id, id ON public.areas FOR EACH ROW EXECUTE FUNCTION areas_set_path();
CREATE TRIGGER trg_areas_type_disciplines AFTER UPDATE OF area_type ON public.areas FOR EACH ROW EXECUTE FUNCTION areas_type_change_disciplines();
CREATE TRIGGER trg_refuse_bucket_copy_area BEFORE INSERT OR UPDATE OF name, parent_id ON public.areas FOR EACH ROW EXECUTE FUNCTION refuse_bucket_copy_area();
CREATE TRIGGER trg_refuse_duplicate_area BEFORE INSERT OR UPDATE OF name, parent_id ON public.areas FOR EACH ROW EXECUTE FUNCTION refuse_duplicate_area();
CREATE TRIGGER blocked_users_cancel_crew_invites AFTER INSERT ON public.blocked_users FOR EACH ROW EXECUTE FUNCTION cancel_crew_invites_on_block();
CREATE TRIGGER blocked_users_end_connection AFTER INSERT ON public.blocked_users FOR EACH ROW EXECUTE FUNCTION end_connection_on_block();
CREATE TRIGGER climb_logs_clear_stale_confirmations AFTER UPDATE ON public.climb_logs FOR EACH ROW EXECUTE FUNCTION climb_logs_clear_stale_confirmations();
CREATE TRIGGER climb_logs_default_visibility BEFORE INSERT ON public.climb_logs FOR EACH ROW EXECUTE FUNCTION climb_logs_default_visibility();
CREATE TRIGGER climb_logs_guard_moderation BEFORE INSERT OR UPDATE ON public.climb_logs FOR EACH ROW EXECUTE FUNCTION guard_moderation_column();
CREATE TRIGGER climb_logs_not_in_future BEFORE INSERT OR UPDATE OF date_climbed ON public.climb_logs FOR EACH ROW EXECUTE FUNCTION climb_logs_not_in_future();
CREATE TRIGGER climb_logs_refresh_stars AFTER INSERT OR DELETE OR UPDATE OF stars, route_id, trip_report_visibility, moderation, user_id ON public.climb_logs FOR EACH ROW EXECUTE FUNCTION climb_logs_refresh_stars();
CREATE TRIGGER climb_logs_screen_after AFTER INSERT OR UPDATE ON public.climb_logs FOR EACH ROW EXECUTE FUNCTION screen_after_insert('trip_report', 'user_id');
CREATE TRIGGER climb_logs_screen_floor BEFORE INSERT OR UPDATE ON public.climb_logs FOR EACH ROW EXECUTE FUNCTION screen_floor('trip_report');
CREATE TRIGGER climb_logs_timestamp BEFORE UPDATE ON public.climb_logs FOR EACH ROW EXECUTE FUNCTION update_climb_logs_timestamp();
CREATE TRIGGER push_on_climb_log AFTER INSERT ON public.climb_logs FOR EACH ROW EXECUTE FUNCTION push_on_climb_log();
CREATE TRIGGER comment_likes_count AFTER INSERT OR DELETE ON public.comment_likes FOR EACH ROW EXECUTE FUNCTION comment_likes_count();
CREATE TRIGGER comments_broadcast_takedown AFTER UPDATE OF moderation ON public.comments FOR EACH ROW EXECUTE FUNCTION broadcast_moderation_takedown();
CREATE TRIGGER comments_guard_likes BEFORE INSERT OR UPDATE ON public.comments FOR EACH ROW EXECUTE FUNCTION comments_guard_likes();
CREATE TRIGGER comments_guard_moderation BEFORE INSERT OR UPDATE ON public.comments FOR EACH ROW EXECUTE FUNCTION guard_moderation_column();
CREATE TRIGGER comments_screen_after AFTER INSERT OR UPDATE ON public.comments FOR EACH ROW EXECUTE FUNCTION screen_after_insert('comment', 'user_id');
CREATE TRIGGER comments_screen_floor BEFORE INSERT OR UPDATE ON public.comments FOR EACH ROW EXECUTE FUNCTION screen_floor('comment');
CREATE TRIGGER comments_set_updated_at BEFORE UPDATE ON public.comments FOR EACH ROW EXECUTE FUNCTION comments_touch_updated_at();
CREATE TRIGGER push_on_comment AFTER INSERT ON public.comments FOR EACH ROW EXECUTE FUNCTION push_on_comment();
CREATE TRIGGER connections_guard_not_blocked BEFORE INSERT ON public.connections FOR EACH ROW EXECUTE FUNCTION guard_connection_not_blocked();
CREATE TRIGGER connections_guard_parties BEFORE UPDATE ON public.connections FOR EACH ROW EXECUTE FUNCTION guard_connection_parties_immutable();
CREATE TRIGGER connections_log_event AFTER INSERT OR DELETE OR UPDATE ON public.connections FOR EACH ROW EXECUTE FUNCTION log_connection_event();
CREATE TRIGGER connections_request_rules BEFORE INSERT ON public.connections FOR EACH ROW EXECUTE FUNCTION guard_connection_request_rules();
CREATE TRIGGER push_on_connection AFTER INSERT OR UPDATE OF status ON public.connections FOR EACH ROW EXECUTE FUNCTION push_on_connection();
CREATE TRIGGER content_reports_notify_admins AFTER INSERT ON public.content_reports FOR EACH ROW EXECUTE FUNCTION _notify_admins_safety();
CREATE TRIGGER contributions_guard_field_edit BEFORE INSERT ON public.contributions FOR EACH ROW EXECUTE FUNCTION guard_field_contribution();
CREATE TRIGGER trg_contribution_applies_agreed_grade AFTER UPDATE OF status ON public.contributions FOR EACH ROW WHEN ((new.status = 'approved'::text)) EXECUTE FUNCTION trg_apply_agreed_grade();
CREATE TRIGGER trg_contribution_applies_approved_area_field AFTER UPDATE OF status ON public.contributions FOR EACH ROW WHEN ((new.status = 'approved'::text)) EXECUTE FUNCTION trg_apply_approved_area_field();
CREATE TRIGGER trg_contribution_applies_approved_route_field AFTER UPDATE OF status ON public.contributions FOR EACH ROW WHEN ((new.status = 'approved'::text)) EXECUTE FUNCTION trg_apply_approved_route_field();
CREATE TRIGGER trg_contribution_area_warning BEFORE INSERT ON public.contributions FOR EACH ROW WHEN ((new.kind = 'area_warning'::text)) EXECUTE FUNCTION guard_area_warning();
CREATE TRIGGER trg_contribution_overturns_ledger AFTER UPDATE OF status ON public.contributions FOR EACH ROW WHEN (((new.status = 'approved'::text) AND (old.status IS DISTINCT FROM 'approved'::text))) EXECUTE FUNCTION _ledger_follow_approval();
CREATE TRIGGER trg_contribution_prior_column_unset BEFORE INSERT ON public.contributions FOR EACH ROW EXECUTE FUNCTION trg_prior_column_is_not_the_senders();
CREATE TRIGGER trg_contribution_prior_value BEFORE UPDATE OF status ON public.contributions FOR EACH ROW EXECUTE FUNCTION trg_capture_prior_value();
CREATE TRIGGER trg_contribution_replaces_own_waiting AFTER INSERT ON public.contributions FOR EACH ROW WHEN (((new.kind = 'field'::text) AND (new.field IS NOT NULL) AND (new.contributor IS NOT NULL) AND (new.status = 'pending'::text))) EXECUTE FUNCTION contribution_replaces_own_waiting();
CREATE TRIGGER trg_contribution_result BEFORE INSERT OR UPDATE ON public.contributions FOR EACH ROW EXECUTE FUNCTION contribution_result();
CREATE TRIGGER trg_contribution_status BEFORE INSERT OR UPDATE ON public.contributions FOR EACH ROW EXECUTE FUNCTION guard_contribution_status();
CREATE TRIGGER trg_contribution_vote BEFORE INSERT ON public.contributions FOR EACH ROW EXECUTE FUNCTION contribution_consensus();
CREATE TRIGGER crew_day_acks_default_rank BEFORE INSERT ON public.crew_day_acks FOR EACH ROW EXECUTE FUNCTION crew_day_acks_default_rank();
CREATE TRIGGER crew_day_acks_settle_day AFTER INSERT OR DELETE OR UPDATE OF date, rank ON public.crew_day_acks FOR EACH ROW EXECUTE FUNCTION crew_settle_day_after_change();
CREATE TRIGGER crew_email_invites_respect_cap BEFORE INSERT ON public.crew_email_invites FOR EACH ROW EXECUTE FUNCTION crew_email_invites_respect_cap();
CREATE TRIGGER crew_float_filings_drop_on_leave AFTER DELETE ON public.crew_members FOR EACH ROW EXECUTE FUNCTION crew_float_filings_drop_on_leave();
CREATE TRIGGER crew_member_gone AFTER DELETE ON public.crew_members FOR EACH ROW EXECUTE FUNCTION crew_member_gone();
CREATE TRIGGER crew_members_answer_accepted AFTER UPDATE OF status ON public.crew_members FOR EACH ROW WHEN (((old.status = 'pending'::text) AND (new.status = 'confirmed'::text))) EXECUTE FUNCTION crew_answer_notice();
CREATE TRIGGER crew_members_answer_declined AFTER DELETE ON public.crew_members FOR EACH ROW WHEN ((old.status = ANY (ARRAY['invited'::text, 'pending'::text]))) EXECUTE FUNCTION crew_answer_notice();
CREATE TRIGGER crew_members_demoted AFTER UPDATE OF status ON public.crew_members FOR EACH ROW EXECUTE FUNCTION crew_member_demoted();
CREATE TRIGGER crew_members_departed AFTER DELETE ON public.crew_members FOR EACH ROW EXECUTE FUNCTION crew_member_departed();
CREATE TRIGGER crew_members_fill_crew AFTER INSERT OR UPDATE OF status ON public.crew_members FOR EACH ROW WHEN ((new.status = 'confirmed'::text)) EXECUTE FUNCTION crew_member_fills_crew();
CREATE TRIGGER crew_members_guard_blocked BEFORE INSERT ON public.crew_members FOR EACH ROW EXECUTE FUNCTION guard_crew_invite_not_blocked();
CREATE TRIGGER crew_members_lock_identity BEFORE UPDATE ON public.crew_members FOR EACH ROW EXECUTE FUNCTION crew_members_lock_identity();
CREATE TRIGGER crew_members_only_self_confirms BEFORE INSERT OR UPDATE OF status ON public.crew_members FOR EACH ROW EXECUTE FUNCTION crew_members_only_self_confirms();
CREATE TRIGGER crew_members_rejoined AFTER INSERT OR UPDATE OF status ON public.crew_members FOR EACH ROW EXECUTE FUNCTION crew_member_rejoined();
CREATE TRIGGER crew_members_respect_cap BEFORE INSERT OR UPDATE OF status ON public.crew_members FOR EACH ROW EXECUTE FUNCTION crew_members_respect_cap();
CREATE TRIGGER crew_members_settle_day AFTER INSERT OR DELETE OR UPDATE OF status ON public.crew_members FOR EACH ROW EXECUTE FUNCTION crew_settle_day_after_change();
CREATE TRIGGER crew_members_stamp_confirmed BEFORE INSERT OR UPDATE OF status ON public.crew_members FOR EACH ROW EXECUTE FUNCTION crew_member_stamp_confirmed();
CREATE TRIGGER crew_removal_votes_drop_stale AFTER DELETE OR UPDATE OF status ON public.crew_members FOR EACH ROW EXECUTE FUNCTION crew_removal_votes_drop_stale();
CREATE TRIGGER crew_rides_drop_on_leave AFTER DELETE ON public.crew_members FOR EACH ROW EXECUTE FUNCTION crew_rides_drop_on_leave();
CREATE TRIGGER push_on_crew_member AFTER INSERT OR UPDATE OF status ON public.crew_members FOR EACH ROW EXECUTE FUNCTION push_on_crew_member();
CREATE TRIGGER crew_reads_server_time BEFORE INSERT OR UPDATE ON public.crew_reads FOR EACH ROW EXECUTE FUNCTION crew_reads_server_time();
CREATE TRIGGER crew_safety_touched AFTER INSERT OR DELETE OR UPDATE ON public.crew_safety_answers FOR EACH ROW EXECUTE FUNCTION crew_safety_touched();
CREATE TRIGGER crew_trip_reports_trip_key BEFORE INSERT ON public.crew_trip_reports FOR EACH ROW EXECUTE FUNCTION crew_trip_report_trip_key();
CREATE TRIGGER crew_disbanded_notice BEFORE DELETE ON public.crews FOR EACH ROW EXECUTE FUNCTION crew_disbanded_notice();
CREATE TRIGGER crews_a_settle_day BEFORE UPDATE OF dates, agreed_date, date_forced, date_auto ON public.crews FOR EACH ROW EXECUTE FUNCTION crew_settle_day_on_row();
CREATE TRIGGER crews_creator_joins AFTER INSERT OR UPDATE OF created_by ON public.crews FOR EACH ROW EXECUTE FUNCTION crew_creator_joins();
CREATE TRIGGER crews_keep_day_while_reportable BEFORE UPDATE OF agreed_date ON public.crews FOR EACH ROW EXECUTE FUNCTION crew_keep_day_while_reportable();
CREATE TRIGGER crews_keep_while_reportable BEFORE DELETE ON public.crews FOR EACH ROW EXECUTE FUNCTION crew_keep_while_reportable();
CREATE TRIGGER crews_open_note_floor BEFORE INSERT OR UPDATE OF open_note ON public.crews FOR EACH ROW EXECUTE FUNCTION crews_open_note_floor();
CREATE TRIGGER crews_size_fills_crew AFTER UPDATE OF cap ON public.crews FOR EACH ROW WHEN ((new.cap IS DISTINCT FROM old.cap)) EXECUTE FUNCTION crew_size_fills_crew();
CREATE TRIGGER push_on_crew_day AFTER UPDATE OF dates ON public.crews FOR EACH ROW EXECUTE FUNCTION push_on_crew_day();
CREATE TRIGGER crews_messages_guard_moderation BEFORE INSERT OR UPDATE ON public.crews_messages FOR EACH ROW EXECUTE FUNCTION guard_moderation_column();
CREATE TRIGGER crews_messages_screen_after AFTER INSERT OR UPDATE ON public.crews_messages FOR EACH ROW EXECUTE FUNCTION screen_after_insert('crew_message', 'user_id');
CREATE TRIGGER crews_messages_screen_floor BEFORE INSERT OR UPDATE ON public.crews_messages FOR EACH ROW EXECUTE FUNCTION screen_floor('crew_message');
CREATE TRIGGER crews_messages_timestamp BEFORE UPDATE ON public.crews_messages FOR EACH ROW EXECUTE FUNCTION update_crews_messages_timestamp();
CREATE TRIGGER push_on_crew_message AFTER INSERT ON public.crews_messages FOR EACH ROW EXECUTE FUNCTION push_on_crew_message();
CREATE TRIGGER trg_group_event_invite_not_past BEFORE INSERT ON public.group_event_invites FOR EACH ROW EXECUTE FUNCTION guard_group_event_not_past();
CREATE TRIGGER trg_group_event_capacity BEFORE INSERT ON public.group_event_rsvps FOR EACH ROW EXECUTE FUNCTION guard_group_event_capacity();
CREATE TRIGGER trg_group_event_rsvp_not_past BEFORE INSERT ON public.group_event_rsvps FOR EACH ROW EXECUTE FUNCTION guard_group_event_not_past();
CREATE TRIGGER trg_group_event_spot_opened AFTER DELETE ON public.group_event_rsvps FOR EACH ROW EXECUTE FUNCTION group_event_spot_opened();
CREATE TRIGGER group_events_guard_moderation BEFORE INSERT OR UPDATE ON public.group_events FOR EACH ROW EXECUTE FUNCTION guard_moderation_column();
CREATE TRIGGER group_events_screen_after AFTER INSERT OR UPDATE ON public.group_events FOR EACH ROW EXECUTE FUNCTION screen_after_insert('group_event', 'host');
CREATE TRIGGER group_events_screen_floor BEFORE INSERT OR UPDATE ON public.group_events FOR EACH ROW EXECUTE FUNCTION screen_floor('group_event');
CREATE TRIGGER trg_group_event_cancelled_notice BEFORE DELETE ON public.group_events FOR EACH ROW EXECUTE FUNCTION group_event_cancelled_notice();
CREATE TRIGGER trg_group_event_cap_raised AFTER UPDATE OF capacity ON public.group_events FOR EACH ROW WHEN ((new.capacity IS DISTINCT FROM old.capacity)) EXECUTE FUNCTION group_event_cap_raised();
CREATE TRIGGER trg_group_event_update BEFORE UPDATE ON public.group_events FOR EACH ROW EXECUTE FUNCTION guard_group_event_update();
CREATE TRIGGER group_members_lock_identity BEFORE UPDATE ON public.group_members FOR EACH ROW EXECUTE FUNCTION group_members_lock_identity();
CREATE TRIGGER push_on_group_member AFTER INSERT OR UPDATE OF status ON public.group_members FOR EACH ROW EXECUTE FUNCTION push_on_group_member();
CREATE TRIGGER trg_group_member_left_drop_rsvps AFTER DELETE ON public.group_members FOR EACH ROW EXECUTE FUNCTION group_member_left_drop_rsvps();
CREATE TRIGGER trg_group_request_approved_notice AFTER UPDATE OF status ON public.group_members FOR EACH ROW WHEN (((old.status = 'pending'::text) AND (new.status = 'active'::text))) EXECUTE FUNCTION group_request_approved_notice();
CREATE TRIGGER group_posts_broadcast_takedown AFTER UPDATE OF moderation ON public.group_posts FOR EACH ROW EXECUTE FUNCTION broadcast_moderation_takedown();
CREATE TRIGGER group_posts_guard_moderation BEFORE INSERT OR UPDATE ON public.group_posts FOR EACH ROW EXECUTE FUNCTION guard_moderation_column();
CREATE TRIGGER group_posts_screen_after AFTER INSERT OR UPDATE ON public.group_posts FOR EACH ROW EXECUTE FUNCTION screen_after_insert('group_post', 'author');
CREATE TRIGGER group_posts_screen_floor BEFORE INSERT OR UPDATE ON public.group_posts FOR EACH ROW EXECUTE FUNCTION screen_floor('group_post');
CREATE TRIGGER trg_group_post_update BEFORE UPDATE ON public.group_posts FOR EACH ROW EXECUTE FUNCTION guard_group_post_update();
CREATE TRIGGER trg_group_report_update BEFORE UPDATE ON public.group_reports FOR EACH ROW EXECUTE FUNCTION guard_group_report_update();
CREATE TRIGGER groups_add_owner AFTER INSERT ON public.groups FOR EACH ROW EXECUTE FUNCTION add_group_creator_as_owner();
CREATE TRIGGER groups_guard_creator BEFORE UPDATE ON public.groups FOR EACH ROW EXECUTE FUNCTION guard_group_immutable_owner();
CREATE TRIGGER groups_guard_moderation BEFORE INSERT OR UPDATE ON public.groups FOR EACH ROW EXECUTE FUNCTION guard_moderation_column();
CREATE TRIGGER groups_place_from_area BEFORE INSERT OR UPDATE ON public.groups FOR EACH ROW EXECUTE FUNCTION groups_place_from_area();
CREATE TRIGGER groups_screen_after AFTER INSERT OR UPDATE ON public.groups FOR EACH ROW EXECUTE FUNCTION screen_after_insert('group', 'created_by');
CREATE TRIGGER groups_screen_floor BEFORE INSERT OR UPDATE ON public.groups FOR EACH ROW EXECUTE FUNCTION screen_floor('group');
CREATE TRIGGER hazard_votes_guard_target BEFORE UPDATE ON public.hazard_votes FOR EACH ROW EXECUTE FUNCTION guard_hazard_vote_target_immutable();
CREATE TRIGGER messages_guard_blocked BEFORE INSERT ON public.messages FOR EACH ROW EXECUTE FUNCTION guard_message_not_blocked();
CREATE TRIGGER messages_guard_moderation BEFORE INSERT OR UPDATE ON public.messages FOR EACH ROW EXECUTE FUNCTION guard_moderation_column();
CREATE TRIGGER messages_guard_stranger_image BEFORE INSERT ON public.messages FOR EACH ROW EXECUTE FUNCTION guard_message_image_from_stranger();
CREATE TRIGGER messages_guard_update BEFORE UPDATE ON public.messages FOR EACH ROW EXECUTE FUNCTION guard_message_update();
CREATE TRIGGER messages_screen_after AFTER INSERT OR UPDATE ON public.messages FOR EACH ROW EXECUTE FUNCTION screen_after_insert('message', 'sender_id');
CREATE TRIGGER messages_screen_floor BEFORE INSERT OR UPDATE ON public.messages FOR EACH ROW EXECUTE FUNCTION screen_floor('message');
CREATE TRIGGER push_on_message AFTER INSERT ON public.messages FOR EACH ROW EXECUTE FUNCTION push_on_message();
CREATE TRIGGER moderation_appeals_notify_admins AFTER INSERT ON public.moderation_appeals FOR EACH ROW EXECUTE FUNCTION _notify_admins_safety();
CREATE TRIGGER trg_partner_areas_validate BEFORE INSERT OR UPDATE ON public.partner_areas FOR EACH ROW EXECUTE FUNCTION partner_areas_validate();
CREATE TRIGGER trg_places_name_search BEFORE INSERT OR UPDATE OF name, name_search, name_canon ON public.places FOR EACH ROW EXECUTE FUNCTION places_set_search();
CREATE TRIGGER guard_self_admin BEFORE INSERT OR UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION prevent_self_admin();
CREATE TRIGGER profiles_username_lock BEFORE INSERT OR UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION profiles_username_lock();
CREATE TRIGGER trg_route_base_checkins_feedback AFTER INSERT OR DELETE OR UPDATE ON public.route_base_checkins FOR EACH ROW EXECUTE FUNCTION route_base_checkins_feedback();
CREATE TRIGGER route_difficulty_ratings_guard_target BEFORE UPDATE ON public.route_difficulty_ratings FOR EACH ROW EXECUTE FUNCTION guard_difficulty_rating_target_immutable();
CREATE TRIGGER trg_route_field_confidence_remirror AFTER DELETE ON public.route_field_confidence FOR EACH ROW EXECUTE FUNCTION _ledger_remirror_after_unlock();
CREATE TRIGGER trg_route_field_evidence_mirror AFTER INSERT OR DELETE OR UPDATE ON public.route_field_evidence FOR EACH ROW EXECUTE FUNCTION _route_field_evidence_mirror();
CREATE TRIGGER trg_route_partner_listings_validate BEFORE INSERT OR UPDATE ON public.route_partner_listings FOR EACH ROW EXECUTE FUNCTION route_partner_listings_validate();
CREATE TRIGGER route_ratings_guard_target BEFORE UPDATE ON public.route_ratings FOR EACH ROW EXECUTE FUNCTION guard_route_rating_target_immutable();
CREATE TRIGGER route_ratings_refresh_stars AFTER INSERT OR DELETE OR UPDATE ON public.route_ratings FOR EACH ROW EXECUTE FUNCTION route_ratings_refresh_stars();
CREATE TRIGGER trg_refuse_duplicate_route BEFORE INSERT OR UPDATE OF name, area_id ON public.routes FOR EACH ROW EXECUTE FUNCTION refuse_duplicate_route();
CREATE TRIGGER trg_routes_area_disciplines AFTER INSERT OR DELETE OR UPDATE OF discipline, area_id ON public.routes FOR EACH ROW EXECUTE FUNCTION routes_bump_area_disciplines();
CREATE TRIGGER trg_routes_area_rollup AFTER INSERT OR DELETE OR UPDATE OF area_id, discipline, grade_system, grade_num ON public.routes FOR EACH ROW EXECUTE FUNCTION routes_bump_area_rollup();
CREATE TRIGGER trg_routes_bump_counts AFTER INSERT OR DELETE OR UPDATE OF area_id ON public.routes FOR EACH ROW EXECUTE FUNCTION routes_bump_counts();
CREATE TRIGGER trg_routes_dominant_discipline AFTER INSERT OR DELETE OR UPDATE OF discipline, area_id ON public.routes FOR EACH ROW EXECUTE FUNCTION routes_bump_dominant_discipline();
CREATE TRIGGER trg_routes_grade_numbers BEFORE INSERT OR UPDATE OF grade, rock_grade, grade_system, discipline, grade_num, rock_grade_num ON public.routes FOR EACH ROW EXECUTE FUNCTION routes_fill_grade_numbers();
CREATE TRIGGER trg_routes_mountaineering_rock BEFORE INSERT OR UPDATE OF discipline, disciplines, grade, rock_grade, alpine_grade ON public.routes FOR EACH ROW EXECUTE FUNCTION routes_mountaineering_with_rock_is_alpine();
CREATE TRIGGER trg_routes_name_search BEFORE INSERT OR UPDATE OF name, name_search ON public.routes FOR EACH ROW EXECUTE FUNCTION set_name_search();
CREATE TRIGGER trg_routes_pins_and_track_not_the_autopilots BEFORE UPDATE OF waypoints, gpx ON public.routes FOR EACH ROW EXECUTE FUNCTION routes_pins_and_track_not_the_autopilots();
CREATE TRIGGER trg_routes_require_leaf BEFORE INSERT OR UPDATE OF area_id ON public.routes FOR EACH ROW EXECUTE FUNCTION routes_require_leaf();
CREATE TRIGGER trg_routes_snow_grade_num BEFORE INSERT OR UPDATE OF grade, snow_grade_num ON public.routes FOR EACH ROW EXECUTE FUNCTION routes_fill_snow_grade_num();
CREATE TRIGGER topo_lines_guard_moderation BEFORE INSERT OR UPDATE ON public.topo_lines FOR EACH ROW EXECUTE FUNCTION guard_moderation_column();
CREATE TRIGGER topo_lines_route_at_topo_place BEFORE INSERT OR UPDATE OF route_id, topo_id ON public.topo_lines FOR EACH ROW EXECUTE FUNCTION topo_line_route_at_topo_place();
CREATE TRIGGER topo_lines_screen_after AFTER INSERT OR UPDATE ON public.topo_lines FOR EACH ROW EXECUTE FUNCTION screen_after_insert('topo_line', 'created_by');
CREATE TRIGGER topo_lines_screen_floor BEFORE INSERT OR UPDATE ON public.topo_lines FOR EACH ROW EXECUTE FUNCTION screen_floor('topo_line');
CREATE TRIGGER topos_guard_moderation BEFORE INSERT OR UPDATE ON public.topos FOR EACH ROW EXECUTE FUNCTION guard_moderation_column();
CREATE TRIGGER topos_place_keeps_its_lines BEFORE UPDATE OF area_id ON public.topos FOR EACH ROW EXECUTE FUNCTION topo_place_keeps_its_lines();
CREATE TRIGGER topos_screen_after AFTER INSERT OR UPDATE ON public.topos FOR EACH ROW EXECUTE FUNCTION screen_after_insert('topo', 'created_by');
CREATE TRIGGER topos_screen_floor BEFORE INSERT OR UPDATE ON public.topos FOR EACH ROW EXECUTE FUNCTION screen_floor('topo');
CREATE TRIGGER user_lists_guard_moderation BEFORE INSERT OR UPDATE ON public.user_lists FOR EACH ROW EXECUTE FUNCTION guard_moderation_column();
CREATE TRIGGER user_lists_screen_after AFTER INSERT OR UPDATE ON public.user_lists FOR EACH ROW EXECUTE FUNCTION screen_after_insert('list', 'user_id');
CREATE TRIGGER user_lists_screen_floor BEFORE INSERT OR UPDATE ON public.user_lists FOR EACH ROW EXECUTE FUNCTION screen_floor('list');
CREATE TRIGGER user_notices_guard_update BEFORE UPDATE ON public.user_notices FOR EACH ROW EXECUTE FUNCTION guard_notice_update();
CREATE TRIGGER user_reports_notify_admins AFTER INSERT ON public.user_reports FOR EACH ROW EXECUTE FUNCTION _notify_admins_safety();
CREATE TRIGGER vouches_guard_blocked BEFORE INSERT OR UPDATE ON public.vouches FOR EACH ROW EXECUTE FUNCTION guard_vouch_not_blocked();
CREATE TRIGGER vouches_keep_marks AFTER DELETE ON public.vouches FOR EACH ROW EXECUTE FUNCTION vouch_keep_marks();
CREATE TRIGGER vouches_rules BEFORE INSERT OR UPDATE ON public.vouches FOR EACH ROW EXECUTE FUNCTION vouch_rules();

-- ── Functions ──────────────────────────────────────────────────────────────────

-- _add_contribution_strike(p_user uuid, p_reason text, p_contribution uuid) · may call: service_role
CREATE OR REPLACE FUNCTION public._add_contribution_strike(p_user uuid, p_reason text, p_contribution uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  uid uuid := auth.uid();
  s   contribution_standing%rowtype;
  n   int;
  new_status text;
  v_until timestamptz;
  v_reason text := rtrim(btrim(coalesce(p_reason, '')), '.');
begin
  if p_user is null or is_admin(p_user) then return; end if;
  insert into contribution_standing (user_id) values (p_user) on conflict (user_id) do nothing;
  select * into s from contribution_standing where user_id = p_user for update;
  n := s.strikes + 1;
  -- A standing the owner raised by hand is never lowered by a strike count.
  new_status := case
    when n >= 5 or s.status = 'banned' then 'banned'
    when n >= 3 or s.status = 'restricted' then 'restricted'
    else 'warned' end;
  v_until := case when new_status = 'restricted' then greatest(coalesce(s.until, now()), now() + interval '90 days') else null end;
  update contribution_standing
     set strikes = n, status = new_status, until = v_until, reason = p_reason, last_strike_at = now(),
         set_by = uid, set_at = now()
   where user_id = p_user;

  if new_status <> s.status then
    insert into moderation_actions (actor, action, target_kind, target_id, target_owner, note)
    values (uid, case new_status when 'banned' then 'contrib_ban' when 'restricted' then 'contrib_restrict' else 'contrib_warn' end,
            'contributor', p_user::text, p_user, 'strike ' || n || ': ' || p_reason);
    if new_status = 'warned' then
      perform _notify(p_user, 'contribution_warning', 'One of your contributions was turned down',
        case when v_reason <> '' then 'Reason: ' || v_reason || '. ' else '' end ||
        'Edits, climbs and areas that are checked and turned down count against your account; after three, contributing is paused for 90 days.',
        jsonb_build_object('contribution', p_contribution));
    elsif new_status = 'restricted' then
      perform _notify(p_user, 'contribution_restricted', 'Contributing is paused for 90 days',
        'Three of your contributions were checked and turned down, so you can''t suggest edits or add climbs and areas for now. You can still flag something that looks wrong, and you can appeal.',
        jsonb_build_object('contribution', p_contribution));
    else
      perform _notify(p_user, 'contribution_banned', 'Contributing is closed for your account',
        'Five of your contributions were checked and turned down. You can appeal.',
        jsonb_build_object('contribution', p_contribution));
    end if;
  end if;
end;
$function$;

-- _area_field_value(p_area_id text, p_field text) · may call: service_role
CREATE OR REPLACE FUNCTION public._area_field_value(p_area_id text, p_field text)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select case p_field
    when 'blurb'         then to_jsonb(a.blurb)
    when 'approach'      then to_jsonb(a.approach)
    when 'approach_min'  then to_jsonb(a.approach_min)
    when 'parking_note'  then to_jsonb(a.parking_note)
    when 'rock'          then to_jsonb(a.rock)
    when 'aspect'        then to_jsonb(a.aspect)
    when 'season_months' then to_jsonb(a.season_months)
    when 'elevation_ft'  then to_jsonb(a.elevation_ft)
    when 'parking_pin'   then case when a.parking_lat is null then null
                              else jsonb_build_object('lat', a.parking_lat, 'lng', a.parking_lng, 'name', a.parking_name) end
  end
  from areas a where a.id = p_area_id;
$function$;

-- _contributor_uuid(p text) · may call: service_role
CREATE OR REPLACE FUNCTION public._contributor_uuid(p text)
 RETURNS uuid
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select case when p ~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$' then p::uuid end;
$function$;

-- _edit_is_empty(v jsonb) · may call: anon, authenticated, public, service_role
CREATE OR REPLACE FUNCTION public._edit_is_empty(v jsonb)
 RETURNS boolean
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select v is null or v = 'null'::jsonb
      or (jsonb_typeof(v) = 'string' and btrim(v #>> '{}') = '')
      or (jsonb_typeof(v) = 'array'  and jsonb_array_length(v) = 0)
      or (jsonb_typeof(v) = 'object' and v = '{}'::jsonb);
$function$;

-- _edit_pins(v jsonb) · may call: anon, authenticated, public, service_role
CREATE OR REPLACE FUNCTION public._edit_pins(v jsonb)
 RETURNS integer
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select count(*)::int from jsonb_array_elements(v) e
   where jsonb_typeof(e) = 'object'
     and coalesce(e ->> 'lat', '') <> '' and coalesce(e ->> 'lng', '') <> '';
$function$;

-- _edit_removes(cur jsonb, nxt jsonb) · may call: anon, authenticated, public, service_role
CREATE OR REPLACE FUNCTION public._edit_removes(cur jsonb, nxt jsonb)
 RETURNS boolean
 LANGUAGE plpgsql
 IMMUTABLE
 SET search_path TO 'public', 'pg_temp'
AS $function$
begin
  if _edit_is_empty(cur) then return false; end if;      -- nothing on the page to lose
  if _edit_is_empty(nxt) then return true; end if;       -- clears the field
  if jsonb_typeof(cur) = 'array' and jsonb_typeof(nxt) = 'array' then
    if jsonb_array_length(nxt) < jsonb_array_length(cur) then return true; end if;
    if _edit_pins(nxt) < _edit_pins(cur) then return true; end if;
  end if;
  return false;
end;
$function$;

-- _edit_value_norm(v jsonb) · may call: anon, authenticated, public, service_role
CREATE OR REPLACE FUNCTION public._edit_value_norm(v jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 IMMUTABLE
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare t text; s text; res jsonb;
begin
  if v is null then return 'null'::jsonb; end if;
  t := jsonb_typeof(v);
  if t = 'string' then
    s := regexp_replace(btrim(lower(v #>> '{}')), '\s+', ' ', 'g');
    s := regexp_replace(s, '\.+$', '');
    if s ~ '^-?[0-9]+(\.[0-9]+)?$' then return to_jsonb(s::numeric); end if;
    return to_jsonb(s);
  elsif t = 'array' then
    select coalesce(jsonb_agg(public._edit_value_norm(e) order by o), '[]'::jsonb) into res
      from jsonb_array_elements(v) with ordinality as a(e, o);
    return res;
  elsif t = 'object' then
    select coalesce(jsonb_object_agg(k, public._edit_value_norm(e)), '{}'::jsonb) into res
      from jsonb_each(v) as a(k, e)
     where not (e = 'null'::jsonb or (jsonb_typeof(e) = 'string' and btrim(e #>> '{}') = ''));
    return res;
  end if;
  return v;
end;
$function$;

-- _field_value_problem(p_route_id text, p_area_id text, p_field text, p_value jsonb) · may call: service_role
CREATE OR REPLACE FUNCTION public._field_value_problem(p_route_id text, p_area_id text, p_field text, p_value jsonb)
 RETURNS text
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  n numeric; lo numeric; hi numeric; unit text; txt text; rlat double precision; rlng double precision;
  e jsonb; plat double precision; plng double precision; prose boolean;
begin
  if p_value is null or jsonb_typeof(p_value) = 'null' then return null; end if;   -- a removal; 0351 handles those
  txt := case when jsonb_typeof(p_value) = 'string' then btrim(p_value #>> '{}') else p_value::text end;

  -- C: the screening floor every other climber-written text passes (0265).
  if screening_match(txt) is not null then
    return 'That wording can''t go on a route page. Please rephrase it.';
  end if;

  -- Numbers, in the units the edit sheet SENDS (SuggestFix CANON): feet for length and high point, metres for
  -- gain/loss, km. Ranges cover every value the live catalog held on 2026-11-24 except 11 impossible lengths
  -- (one 99,999,999 ft), which the worklist carries: angle 95° and a 170-pitch route are real.
  select r.lo, r.hi, r.unit into lo, hi, unit from (values
    ('highPointFt', -300::numeric, 20400::numeric, 'ft'), ('length', 1, 15000, 'ft'), ('dist', 0, 300, 'km'),
    ('gain', 0, 6500, 'm'), ('loss', 0, 6500, 'm'), ('angle', 0, 180, '°'), ('pitchCount', 1, 200, 'pitches'),
    ('draws', 0, 80, 'draws'), ('alpineDraws', 0, 40, 'draws'), ('screws', 0, 40, 'screws'),
    ('bolts', 0, 300, 'bolts'), ('pads', 0, 20, 'pads'), ('approach_min', 1, 600, 'minutes'), ('elevation_ft', -300, 29100, 'ft')
  ) as r(field, lo, hi, unit) where r.field = p_field;
  if found then
    n := _jnum(p_value);
    if n is null then
      if txt = '' then return null; end if;
      return 'That should be a number.';
    end if;
    if n < lo or n > hi then
      return 'That number is outside what is possible here (' || lo || '–' || hi || ' ' || unit || '). Check the units.';
    end if;
    return null;
  end if;

  -- Grades: short, and shaped like a grade. (Free text is allowed where the picker has no scale.)
  if p_field in ('grade', 'rockGrade') then
    if jsonb_typeof(p_value) <> 'string' then return 'A grade is a short piece of text, like 5.9 or WI3.'; end if;
    if char_length(txt) > 30 then return 'A grade is short, like 5.10a or Class 3 — put the explanation in a note.'; end if;
    if txt <> '' and (picker_grade_num(txt)).sys is null
       and txt !~* '^(class|easy|mod|steep|difficult|grade|[0-9]|5\.|v[0-9b?-]|b[0-9]|wi|ai|m[0-9]|a[0-9]|c[0-9]|[ivx]+( |$)|f\+?$|f |pd|ad|td|ed|d[+-]?$|d |s\.?$)' then  -- (a Postgres regex has no \b)
      return 'That doesn''t look like a grade. Use the picker, or a grade like 5.9, V4, WI3, M5, A2 or Class 3.';
    end if;
    return null;
  end if;

  -- Pins: a real coordinate, near the climb.
  if p_field in ('waypoints', 'parking_pin') then
    if p_route_id is not null then select r.lat, r.lng into rlat, rlng from routes r where r.id = p_route_id;
    elsif p_area_id is not null then select a.lat, a.lng into rlat, rlng from areas a where a.id = p_area_id; end if;
    for e in select x from jsonb_array_elements(case when jsonb_typeof(p_value) = 'array' then p_value else jsonb_build_array(p_value) end) x loop
      if jsonb_typeof(e) = 'object' and e ? 'lat' and e ? 'lng' then
        plat := _jnum(e -> 'lat'); plng := _jnum(e -> 'lng');
        if plat is null or plng is null or plat not between -90 and 90 or plng not between -180 and 180 or (plat = 0 and plng = 0) then
          return 'One of the pins has no real coordinate.';
        end if;
        if rlat is not null and rlng is not null and _km(rlat, rlng, plat, plng) > 40 then
          return 'One of the pins is ' || round(_km(rlat, rlng, plat, plng)::numeric) || ' km from this climb. Check where it was dropped.';
        end if;
      end if;
    end loop;
    return null;
  end if;

  if p_field = 'permitUrl' then
    if txt <> '' and txt !~* '^https?://[^\s]+$' then return 'A permit link starts with https:// and has no spaces.'; end if;
    return null;
  end if;

  -- Prose: no links or email addresses (the page never names a source). Fields made for contacts keep them.
  select coalesce(cf.is_prose, false) into prose from contribution_fields cf where cf.form_key = p_field;
  if (coalesce(prose, false) or jsonb_typeof(p_value) = 'string')
     and p_field not in ('permit', 'access', 'emergency', 'road', 'approachLogistics') then
    if txt ~* '(https?://|www\.[a-z0-9-]+\.)' then return 'Links can''t go in route text. Describe it in your own words.'; end if;
    if txt ~* '[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}' then return 'Email addresses can''t go in route text.'; end if;
  end if;
  return null;
end;
$function$;

-- _is_review_bot(uid uuid) · may call: service_role
CREATE OR REPLACE FUNCTION public._is_review_bot(uid uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select uid is not null and (
    exists (select 1 from review_bot_accounts b where b.user_id = uid)
    or exists (select 1 from auth.users u where u.id = uid and lower(u.email) = 'review-bot@climbmatch.app'));
$function$;

-- _jnum(v jsonb) · may call: anon, authenticated, public, service_role
CREATE OR REPLACE FUNCTION public._jnum(v jsonb)
 RETURNS numeric
 LANGUAGE sql
 IMMUTABLE
AS $function$
  select case
    when v is null or jsonb_typeof(v) = 'null' then null
    when jsonb_typeof(v) = 'number' then (v #>> '{}')::numeric
    when jsonb_typeof(v) = 'string' and btrim(v #>> '{}') ~ '^-?[0-9]+(\.[0-9]+)?$' then btrim(v #>> '{}')::numeric
  end;
$function$;

-- _km(lat1 double precision, lng1 double precision, lat2 double precision, lng2 double precision) · may call: anon, authenticated, public, service_role
CREATE OR REPLACE FUNCTION public._km(lat1 double precision, lng1 double precision, lat2 double precision, lng2 double precision)
 RETURNS double precision
 LANGUAGE sql
 IMMUTABLE
AS $function$
  select 6371.0 * 2 * asin(sqrt(power(sin(radians(lat2 - lat1) / 2), 2)
       + cos(radians(lat1)) * cos(radians(lat2)) * power(sin(radians(lng2 - lng1) / 2), 2)));
$function$;

-- _ledger_after_withdrawal(p_id uuid) · may call: service_role
CREATE OR REPLACE FUNCTION public._ledger_after_withdrawal(p_id uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare w contributions%rowtype;
begin
  select * into w from contributions where id = p_id;
  if not found or w.kind <> 'field' or w.route_id is null or w.field is null then return; end if;
  perform _ledger_sync(w.route_id, w.field, p_id);
end;
$function$;

-- _ledger_expected(p_field text, raw jsonb) · may call: service_role
CREATE OR REPLACE FUNCTION public._ledger_expected(p_field text, raw jsonb)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select case when p_field = 'grade' then raw
              when _route_field_column(p_field) is null then null
              else _route_field_to_column(p_field, raw) end;
$function$;

-- _ledger_follow_approval() · may call: service_role
CREATE OR REPLACE FUNCTION public._ledger_follow_approval()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
begin
  if new.kind = 'field' and new.route_id is not null and new.field is not null then
    perform _ledger_sync(new.route_id, new.field, null);
  end if;
  return null;
end;
$function$;

-- _ledger_remirror_after_unlock() · may call: service_role
CREATE OR REPLACE FUNCTION public._ledger_remirror_after_unlock()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare m text;
begin
  -- Only an OWNER-set row hid a mirror. Deleting the mirror row itself (set_by null) is the owner's
  -- Unlock of a research lock on the desk's Locks tab, and must stay deleted: re-mirroring it made Unlock
  -- a no-op that still said the field was back to its computed level.
  if old.set_by is null then return null; end if;
  select e.method into m
    from route_field_evidence e join contribution_fields cf on cf.column_name = split_part(e.field, '/', 1)
   where e.route_id = old.route_id and cf.form_key = old.field and e.level in ('locked', 'locked-1src')
   order by e.set_at desc limit 1;
  if m is not null then
    insert into route_field_confidence (route_id, field, level, reason, set_by, set_at)
    values (old.route_id, old.field, 'high', 'research: ' || m, null, now())
    on conflict (route_id, field) do nothing;
  end if;
  return null;
end;
$function$;

-- _ledger_same(p_field text, a jsonb, b jsonb) · may call: service_role
CREATE OR REPLACE FUNCTION public._ledger_same(p_field text, a jsonb, b jsonb)
 RETURNS boolean
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select case when p_field = 'grade' and jsonb_typeof(a) = 'string' and jsonb_typeof(b) = 'string'
              then btrim(a #>> '{}') = btrim(b #>> '{}')
              else a is not distinct from b end;
$function$;

-- _ledger_sync(p_route_id text, p_field text, p_withdrawn uuid) · may call: service_role
CREATE OR REPLACE FUNCTION public._ledger_sync(p_route_id text, p_field text, p_withdrawn uuid DEFAULT NULL::uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  col text; wcol text; written_type boolean; cur jsonb; wexp jsonb;
  any_standing boolean; l_id uuid; h_id uuid; h_by uuid;
  e route_field_evidence; hist jsonb; rest jsonb; b jsonb; bval jsonb; n int; i int;
  derived boolean; from_row boolean; b_locked boolean; lvl text; who text; mark text;
begin
  if p_route_id is null or p_field is null then return; end if;
  select cf.column_name into col from contribution_fields cf where cf.form_key = p_field;
  if col is null then return; end if;
  if not exists (select 1 from route_field_evidence x
                  where x.route_id = p_route_id and (x.field = col or left(x.field, length(col) + 1) = col || '/')) then
    return;
  end if;

  wcol := case when p_field = 'grade' then 'grade' else _route_field_column(p_field) end;
  written_type := wcol is not null and wcol = col;
  if written_type then cur := _route_column_value(p_route_id, col); end if;

  select exists (select 1 from contributions c join contribution_fields cf on cf.form_key = c.field
                  where c.route_id = p_route_id and c.kind = 'field' and c.status = 'approved'
                    and cf.column_name = col) into any_standing;
  select c.id into l_id from contributions c
   where c.route_id = p_route_id and c.kind = 'field' and c.field = p_field and c.status = 'approved'
   order by c.reviewed_at desc nulls last, c.created_at desc limit 1;
  if written_type then
    select c.id, c.reviewed_by into h_id, h_by from contributions c
     where c.route_id = p_route_id and c.kind = 'field' and c.field = p_field and c.status = 'approved'
       and _ledger_same(p_field, cur, _ledger_expected(p_field, coalesce(c.applied_value, c.value)))
     order by c.reviewed_at desc nulls last, c.created_at desc limit 1;
    if p_withdrawn is not null then
      select _ledger_expected(p_field, coalesce(c.applied_value, c.value)) into wexp from contributions c where c.id = p_withdrawn;
    end if;
  end if;
  mark := coalesce(h_id::text, l_id::text, 'another-field');

  for e in select * from route_field_evidence x
            where x.route_id = p_route_id and (x.field = col or left(x.field, length(col) + 1) = col || '/')
            for update loop
    hist := e.history;
    n := jsonb_array_length(hist);
    -- the run of approval-pushed entries on top of the history: hist[i .. n-1]
    i := n;
    while i > 0 and (hist -> (i - 1)) ->> 'overturned_by' is not null loop i := i - 1; end loop;
    select coalesce(jsonb_agg(t.x order by t.ord), '[]'::jsonb) into rest
      from jsonb_array_elements(hist) with ordinality as t(x, ord) where t.ord <= i;

    from_row := true;
    derived := false;
    if i < n then
      b    := hist -> i;                                         -- the deepest entry of the run
      bval := case when jsonb_typeof(b -> 'value') = 'null' then null else b -> 'value' end;
      derived := (e.method = 'owner' and e.evidence -> 0 ->> 'contribution' is not null)
                 or (e.value is not distinct from bval and e.method = b ->> 'method'
                     and e.evidence is not distinct from b -> 'evidence');
      from_row := not derived;                                   -- a batch re-recorded the row: IT is the base
      if from_row then
        -- the run's entries stay on the history as ordinary past records, no longer as an approval's
        select coalesce(jsonb_agg(case when t.ord > i then t.x - 'overturned_by' else t.x end order by t.ord), '[]'::jsonb)
          into rest from jsonb_array_elements(hist) with ordinality as t(x, ord);
      end if;
    end if;
    if from_row then
      b := jsonb_build_object('value', e.value, 'method', e.method, 'level', e.level, 'evidence', e.evidence,
                              'expires_at', e.expires_at, 'batch', e.batch);
      bval := e.value;
    end if;
    b_locked := b ->> 'level' in ('locked', 'locked-1src');

    if not any_standing then
      lvl := b ->> 'level';
      -- a locked row a batch wrote after the approval, agreeing with it: the column has gone back
      if p_withdrawn is not null and from_row and e.field = col and written_type and b_locked
         and wexp is not null and _ledger_same(p_field, bval, wexp) and not _ledger_same(p_field, cur, bval) then
        lvl := 'disputed';
      end if;
      update route_field_evidence
         set value = bval, method = b ->> 'method', level = lvl, evidence = b -> 'evidence',
             expires_at = (b ->> 'expires_at')::timestamptz, batch = b ->> 'batch', history = rest, set_at = now()
       where route_id = e.route_id and field = e.field
         and (value is distinct from bval or method <> b ->> 'method' or level <> lvl
              or evidence is distinct from b -> 'evidence' or history is distinct from rest);
      continue;
    end if;

    -- BASE goes (back) onto the history as the one approval-pushed entry
    b := b || jsonb_build_object('replaced_at', coalesce(b -> 'replaced_at', to_jsonb(now())), 'overturned_by', mark);

    if e.field = col and written_type and h_id is not null then
      who := case when h_by is null then 'unknown' when _is_review_bot(h_by) then 'ai'
                  when is_admin(h_by) then 'owner' else 'reviewer' end;
      lvl := case when not b_locked then b ->> 'level' when h_id = l_id then 'locked' else 'disputed' end;
      update route_field_evidence
         set value = cur, method = 'owner', level = lvl,
             evidence = case when method = 'owner' and evidence -> 0 ->> 'contribution' = h_id::text then evidence
                             else jsonb_build_array(jsonb_build_object('owner', true, 'contribution', h_id, 'by', who,
                                    'fact', 'Approved on the Review desk', 'approved_at', now())) end,
             expires_at = null, batch = 'owner-approval', history = rest || jsonb_build_array(b), set_at = now()
       where route_id = e.route_id and field = e.field;
    else
      lvl := case when b_locked then 'disputed' else b ->> 'level' end;
      update route_field_evidence
         set value = bval, method = b ->> 'method', level = lvl, evidence = b -> 'evidence',
             expires_at = (b ->> 'expires_at')::timestamptz, batch = b ->> 'batch',
             history = rest || jsonb_build_array(b), set_at = now()
       where route_id = e.route_id and field = e.field;
    end if;
  end loop;
end;
$function$;

-- _notify(p_user uuid, p_kind text, p_title text, p_body text, p_link jsonb) · may call: service_role
CREATE OR REPLACE FUNCTION public._notify(p_user uuid, p_kind text, p_title text, p_body text DEFAULT NULL::text, p_link jsonb DEFAULT NULL::jsonb)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
begin
  if p_user is null then return; end if;
  insert into user_notices (user_id, kind, title, body, link)
  values (p_user, p_kind, left(p_title, 200), left(p_body, 2000), p_link);
end;
$function$;

-- _notify_admins_safety() · may call: service_role
CREATE OR REPLACE FUNCTION public._notify_admins_safety()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  a      record;
  v_desk text := 'safety';
  v_title text;
  v_body  text;
begin
  begin
    if tg_table_name = 'user_reports' then
      v_title := case when new.reporter_label = 'Automatic screening' then 'Held by automatic screening' else 'Safety report: ' || coalesce(new.reason, 'no reason given') end;
      v_body  := 'About ' || coalesce(nullif(new.reported_name, ''), 'a climber') || '. Open the Review desk to act; the target is 24 hours.';
    elsif tg_table_name = 'content_reports' then
      v_title := 'A route photo was reported';
      v_body  := 'Open the Review desk to keep it up or take it down; the target is 24 hours.';
    else
      if new.target_kind = 'contributing' then v_desk := 'appeals'; end if;
      v_title := case new.target_kind when 'account' then 'Appeal: a suspended or banned climber'
                                      when 'contributing' then 'Appeal: a paused contributor'
                                      else 'Appeal: removed content' end;
      v_body  := 'Someone asked for another look. Open the Review desk to decide.';
    end if;
    for a in select id from profiles where is_admin loop
      perform _notify(a.id, 'safety_report', v_title, v_body, jsonb_build_object('desk', v_desk));
    end loop;
  exception when others then
    raise warning '_notify_admins_safety: %', sqlerrm;
  end;
  return null;
end;
$function$;

-- _route_column_value(p_route_id text, p_col text) · may call: service_role
CREATE OR REPLACE FUNCTION public._route_column_value(p_route_id text, p_col text)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select coalesce(to_jsonb(r) -> p_col, 'null'::jsonb) from routes r where r.id = p_route_id;
$function$;

-- _route_field_column(p_field text) · may call: service_role
CREATE OR REPLACE FUNCTION public._route_field_column(p_field text)
 RETURNS text
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select cf.column_name
    from contribution_fields cf
   where cf.form_key = p_field
     and cf.column_name is not null
     and p_field in (
       -- text
       'name','fa','ffa','fwa','rock','aspect','season','protRating','aidGrade','ropeType','ropeNote','ascender',
       'landing','startType','location','anchor','fixedGear','rockQuality','wet','crux','rockGrade','iceGrade',
       'face','alpineGrade','commit','rap','rappelCountNote','outingShape','permit','comms','approach',
       'descentText','overview','beta','bestSeason','sun','glacierTravel','snowInSeason','snowFreeFrom',
       -- numbers
       'pitchCount','angle','pads','bolts','alpineDraws','highPointFt','length','gain','loss','dist',
       -- lists
       'haz','objHaz','altNames','whatToBring','watchOut','proTips','extraFacts');
$function$;

-- _route_field_evidence_mirror() · may call: service_role
CREATE OR REPLACE FUNCTION public._route_field_evidence_mirror()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  r route_field_evidence;
  col text;
begin
  r := coalesce(new, old);
  col := split_part(r.field, '/', 1);
  if tg_op <> 'DELETE' and new.level in ('locked', 'locked-1src') then
    insert into route_field_confidence (route_id, field, level, reason, set_by, set_at)
    select r.route_id, cf.form_key, 'high', 'research: ' || new.method, null, now()
      from contribution_fields cf
     where cf.column_name = col
    on conflict (route_id, field) do update
       set level = 'high', reason = excluded.reason, set_at = now()
     where route_field_confidence.set_by is null;
  else
    -- unlocked or deleted: drop only the mirror rows this trigger wrote, and only when no other
    -- locked evidence row (another pin of the same column) still holds the field.
    if not exists (
      select 1 from route_field_evidence e
       where e.route_id = r.route_id and split_part(e.field, '/', 1) = col
         and e.level in ('locked', 'locked-1src')
         and (tg_op = 'DELETE' or e.field <> r.field)
    ) then
      delete from route_field_confidence c
       using contribution_fields cf
       where c.route_id = r.route_id and c.field = cf.form_key and cf.column_name = col
         and c.set_by is null and c.reason like 'research:%';
    end if;
  end if;
  return null;
end $function$;

-- _route_field_level_for(r routes, p_field text) · may call: service_role
CREATE OR REPLACE FUNCTION public._route_field_level_for(r routes, p_field text)
 RETURNS text
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  f      contribution_fields%rowtype;
  v      jsonb;
  explicit text;
  ex_by  uuid;
  ex_why text;
  v_empty boolean;
  lvl    text;
begin
  select level, set_by, reason into explicit, ex_by, ex_why
    from route_field_confidence where route_id = r.id and field = p_field;
  -- The owner's hand-set level always wins.
  if explicit is not null and ex_by is not null then return explicit; end if;

  select * into f from contribution_fields where form_key = p_field;
  if not found then return coalesce(explicit, 'medium'); end if;

  if f.column_name is null then
    v_empty := true;
  else
    v := to_jsonb(r) -> f.column_name;
    v_empty := v is null or v = 'null'::jsonb
      or (jsonb_typeof(v) = 'string' and btrim(v #>> '{}') = '')
      or (jsonb_typeof(v) = 'array'  and jsonb_array_length(v) = 0)
      or (jsonb_typeof(v) = 'object' and v = '{}'::jsonb);
  end if;
  if v_empty and exists (select 1 from contributions c where c.route_id = r.id and c.kind = 'field'
                          and c.field = p_field and c.status = 'approved') then
    v_empty := false;
  end if;
  if v_empty then return 'low'; end if;

  -- A mirrored research lock (0437) or an approval's upsert (0309) on a field that holds something.
  if explicit is not null then
    if ex_why = 'research: single-source' then return 'medium'; end if;
    return explicit;
  end if;

  if p_field in ('name') then return 'high'; end if;
  if p_field in ('discipline', 'rockStyle') then return 'high'; end if;
  if p_field = 'grade' and r.discipline in ('sport', 'trad', 'toprope', 'bouldering', 'ice', 'aid', 'mixed') then
    return 'high';
  end if;
  if r.verif is not null and r.verif ->> 'status' = 'verified' then return 'high'; end if;
  if f.is_gear and r.gear_confidence = 'verified' then return 'high'; end if;

  lvl := 'medium';
  if f.is_gear and r.gear_confidence = 'inferred' then lvl := 'low'; end if;
  if f.is_prose and coalesce(r.auto_generated, false) then lvl := 'low'; end if;
  if lvl = 'medium' and exists (select 1 from route_flags where route_id = r.id and (field = p_field or p_field = any(fields)) and status = 'open') then
    lvl := 'low';
  end if;
  return lvl;
end;
$function$;

-- _route_field_to_column(p_field text, raw jsonb) · may call: service_role
CREATE OR REPLACE FUNCTION public._route_field_to_column(p_field text, raw jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 IMMUTABLE
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  txt text; n numeric; arr jsonb;
begin
  if raw is null then return null; end if;

  if p_field in ('name','fa','ffa','fwa','rock','aspect','season','protRating','aidGrade','ropeType','ropeNote',
                 'ascender','landing','startType','location','anchor','fixedGear','rockQuality','wet','crux',
                 'rockGrade','iceGrade','face','alpineGrade','commit','rap','rappelCountNote','outingShape',
                 'permit','comms','approach','descentText','overview','beta','bestSeason','sun',
                 'glacierTravel','snowInSeason','snowFreeFrom') then
    if jsonb_typeof(raw) = 'null' then txt := '';
    elsif jsonb_typeof(raw) = 'string' then txt := btrim(raw #>> '{}');
    else return null; end if;                                  -- an object or a list is not this column's text
    if txt = '' then
      if p_field = 'name' then return null; end if;            -- a route always has a name
      return 'null'::jsonb;
    end if;
    return to_jsonb(txt);
  end if;

  if p_field in ('pitchCount','angle','pads','bolts','alpineDraws','highPointFt','length','gain','loss','dist') then
    if jsonb_typeof(raw) = 'null' or (jsonb_typeof(raw) = 'string' and btrim(raw #>> '{}') = '') then
      return 'null'::jsonb;
    end if;
    n := _jnum(raw);
    if n is null then return null; end if;
    -- An adjusted value at approval (p_value) is not range-checked the way a climber's is, and ::int on a
    -- huge number aborted the approval with "integer out of range". Say what is wrong instead.
    if abs(n) > 100000000 then
      raise exception 'That number is too large for this field.' using errcode = 'P0001';
    end if;
    -- The edit sheet sends canonical units (SuggestFix CANON): length and high point in FEET, gain and loss in
    -- METRES, distance in km. The columns are length_m, gain_ft, loss_ft, dist_km.
    return case p_field
      when 'length' then to_jsonb(round(n * 0.3048)::int)
      when 'gain'   then to_jsonb(round(n * 3.28084)::int)
      when 'loss'   then to_jsonb(round(n * 3.28084)::int)
      when 'dist'   then to_jsonb(round(n, 3))
      else to_jsonb(round(n)::int) end;
  end if;

  if p_field in ('haz','objHaz','altNames') then
    -- comma lists (CONV.haz / objHaz / altNames); an array the sheet already split passes through
    if jsonb_typeof(raw) = 'array' then
      if exists (select 1 from jsonb_array_elements(raw) e where jsonb_typeof(e) <> 'string') then return null; end if;
      select coalesce(jsonb_agg(btrim(e #>> '{}') order by o), '[]'::jsonb) into arr
        from jsonb_array_elements(raw) with ordinality x(e, o) where btrim(e #>> '{}') <> '';
    elsif jsonb_typeof(raw) in ('string','null') then
      select coalesce(jsonb_agg(btrim(s) order by o), '[]'::jsonb) into arr
        from regexp_split_to_table(coalesce(raw #>> '{}', ''), ',\s*') with ordinality x(s, o) where btrim(s) <> '';
    else return null; end if;
    return case when jsonb_array_length(arr) = 0 then 'null'::jsonb else arr end;
  end if;

  if p_field in ('whatToBring','watchOut','proTips') then
    -- one per line (CONV.whatToBring / watchOut / proTips); a line of punctuation alone is dropped
    if jsonb_typeof(raw) = 'array' then
      if exists (select 1 from jsonb_array_elements(raw) e where jsonb_typeof(e) <> 'string') then return null; end if;
      arr := raw;
    elsif jsonb_typeof(raw) in ('string','null') then
      select coalesce(jsonb_agg(btrim(s) order by o), '[]'::jsonb) into arr
        from regexp_split_to_table(coalesce(raw #>> '{}', ''), '\n+') with ordinality x(s, o)
       where (p_field = 'proTips' and btrim(s) <> '')
          or (p_field <> 'proTips' and regexp_replace(s, '[;,.\s—–-]', '', 'g') <> '');
    else return null; end if;
    return case when jsonb_array_length(arr) = 0 then 'null'::jsonb else arr end;
  end if;

  if p_field = 'extraFacts' then
    -- "Label: value" one per line (CONV.extraFacts, 0461): split at the first colon, 60 / 300 characters, 20 rows
    if jsonb_typeof(raw) = 'array' then arr := raw;
    elsif jsonb_typeof(raw) in ('string','null') then
      select coalesce(jsonb_agg(jsonb_build_object('label', l, 'value', v) order by o), '[]'::jsonb) into arr
        from (select o, left(btrim(split_part(s, ':', 1)), 60) as l,
                     left(btrim(substr(s, strpos(s, ':') + 1)), 300) as v
                from regexp_split_to_table(coalesce(raw #>> '{}', ''), '\n+') with ordinality x(s, o)
               where strpos(s, ':') > 0) y
       where l <> '' and v <> '';
      if jsonb_array_length(arr) > 20 then
        select jsonb_agg(e order by i) into arr from jsonb_array_elements(arr) with ordinality z(e, i) where i <= 20;
      end if;
    else return null; end if;
    return case when jsonb_array_length(arr) = 0 then 'null'::jsonb else arr end;
  end if;

  return null;
end;
$function$;

-- _set_content_moderation(p_kind text, p_id text, p_state text) · may call: service_role
CREATE OR REPLACE FUNCTION public._set_content_moderation(p_kind text, p_id text, p_state text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare v_owner uuid;
begin
  perform set_config('app.moderation_bypass', 'on', true);
  if    p_kind = 'message'      then update messages       set moderation = p_state where id::text = p_id returning sender_id  into v_owner;
  elsif p_kind = 'crew_message' then update crews_messages set moderation = p_state where id::text = p_id returning user_id    into v_owner;
  elsif p_kind = 'group_post'   then update group_posts    set moderation = p_state where id::text = p_id returning author     into v_owner;
  elsif p_kind = 'group_event'  then update group_events   set moderation = p_state where id::text = p_id returning host       into v_owner;
  elsif p_kind = 'comment'      then update comments       set moderation = p_state where id::text = p_id returning user_id    into v_owner;
  elsif p_kind = 'trip_report'  then update climb_logs     set moderation = p_state where id::text = p_id returning user_id    into v_owner;
  elsif p_kind = 'group'        then update groups         set moderation = p_state where id::text = p_id returning created_by into v_owner;
  elsif p_kind = 'topo'         then update topos          set moderation = p_state where id::text = p_id returning created_by into v_owner;
  elsif p_kind = 'topo_line'    then update topo_lines     set moderation = p_state where id::text = p_id returning created_by into v_owner;
  elsif p_kind = 'list'         then update user_lists     set moderation = p_state where id::text = p_id returning user_id    into v_owner;
  elsif p_kind = 'vouch'        then update vouches        set moderation = p_state where id::text = p_id returning from_id    into v_owner;
  else raise exception 'content of kind % cannot be held or removed', p_kind;
  end if;
  perform set_config('app.moderation_bypass', '', true);
  return v_owner;
end;
$function$;

-- _write_route_column(p_route_id text, p_col text, p_val jsonb) · may call: service_role
CREATE OR REPLACE FUNCTION public._write_route_column(p_route_id text, p_col text, p_val jsonb)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
begin
  if p_col is null or p_val is null then return false; end if;
  if not exists (select 1 from pg_attribute
                  where attrelid = 'public.routes'::regclass and attname = p_col and attnum > 0 and not attisdropped) then
    return false;
  end if;
  execute format(
    'update public.routes set %1$I = (jsonb_populate_record(null::public.routes, $1)).%1$I
      where id = $2 and %1$I is distinct from (jsonb_populate_record(null::public.routes, $1)).%1$I', p_col)
    using jsonb_build_object(p_col, p_val), p_route_id;
  return true;
exception when others then
  raise warning 'route % column % was not written (%): the approval stands and the page overlays it', p_route_id, p_col, sqlerrm;
  return false;
end;
$function$;

-- _ymd_or_null(p text) · may call: anon, authenticated, public, service_role
CREATE OR REPLACE FUNCTION public._ymd_or_null(p text)
 RETURNS date
 LANGUAGE plpgsql
 IMMUTABLE
 SET search_path TO 'public', 'pg_temp'
AS $function$
begin
  if p is null or p !~ '^\d{4}-\d{2}-\d{2}$' then return null; end if;
  return p::date;
exception when others then
  return null;
end $function$;

-- accessibility_report_queue(p_status text) · may call: authenticated, service_role
CREATE OR REPLACE FUNCTION public.accessibility_report_queue(p_status text DEFAULT 'open'::text)
 RETURNS TABLE(id uuid, created_at timestamp with time zone, status text, problem text, screen text, assistive text, reply_to text, reporter_name text, from_guest boolean)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
begin
  if not is_admin(auth.uid()) then
    raise exception 'admin only' using errcode = '42501';
  end if;
  return query
    select r.id, r.created_at, r.status, r.problem, r.screen, r.assistive,
           coalesce(r.contact_email, u.email::text), p.name, (r.user_id is null)
      from accessibility_reports r
      left join auth.users u on u.id = r.user_id
      left join profiles p on p.id = r.user_id
     where p_status is null or r.status = p_status
     order by r.created_at asc
     limit 200;
end;
$function$;

-- add_crew_gear_item(p_crew_id uuid, p_item text) · may call: authenticated, service_role
CREATE OR REPLACE FUNCTION public.add_crew_gear_item(p_crew_id uuid, p_item text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare n integer;
begin
  if auth.uid() is not null and not public.is_active_user(auth.uid()) then
    raise exception 'This account cannot post right now.' using errcode = '42501';
  end if;
  if auth.uid() is null then raise exception 'sign in to coordinate gear'; end if;
  if p_item is null or length(trim(p_item)) = 0 or length(p_item) > 80 then
    raise exception 'a gear item must be 1-80 characters'; end if;
  if not exists (select 1 from crew_members where crew_id = p_crew_id and user_id = auth.uid() and status in ('confirmed','pending')) then
    raise exception 'you are not in this crew'; end if;
  if exists (select 1 from crew_members m, unnest(m.gear_extras) g
              where m.crew_id = p_crew_id and m.user_id = auth.uid() and lower(g) = lower(p_item)) then
    return; end if;
  update crew_members set gear_extras = array_append(gear_extras, p_item)
   where crew_id = p_crew_id and user_id = auth.uid() and coalesce(array_length(gear_extras,1),0) < 50;
  get diagnostics n = row_count;
  if n = 0 then raise exception 'too many gear items'; end if;
end;
$function$;

-- add_group_creator_as_owner() · may call: anon, authenticated, public, service_role
CREATE OR REPLACE FUNCTION public.add_group_creator_as_owner()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
begin
  insert into group_members (group_id, user_id, role) values (new.id, new.created_by, 'owner');
  return new;
end;
$function$;

-- admin_base_checkins() · may call: authenticated, service_role
CREATE OR REPLACE FUNCTION public.admin_base_checkins()
 RETURNS TABLE(route_id text, lat double precision, lng double precision, climbers integer, total integer, confirmed boolean)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
begin
  if auth.uid() is null or not coalesce(is_admin(auth.uid()), false) then
    raise exception 'only the ClimbMatch admin can list base check-ins' using errcode = '42501';
  end if;
  return query
    select g.rid, t.lat, t.lng, t.n, g.cnt::integer, t.confirmed
      from (select c.route_id as rid, count(*) as cnt, max(c.updated_at) as last
              from route_base_checkins c group by c.route_id order by max(c.updated_at) desc limit 200) g
      cross join lateral (select s.lat, s.lng, s.n, s.confirmed from route_base_spots(g.rid) s limit 1) t
     order by g.last desc;
end;
$function$;

-- app_feedback_queue(p_status text) · may call: authenticated, service_role
CREATE OR REPLACE FUNCTION public.app_feedback_queue(p_status text DEFAULT 'open'::text)
 RETURNS TABLE(id uuid, created_at timestamp with time zone, status text, kind text, stars smallint, message text, platform text, app_version text, reply_to text, sender_name text, from_guest boolean)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
begin
  if not is_admin(auth.uid()) then
    raise exception 'admin only' using errcode = '42501';
  end if;
  return query
    select f.id, f.created_at, f.status, f.kind, f.stars, f.message, f.platform, f.app_version,
           coalesce(f.contact_email, u.email::text), p.name, (f.user_id is null)
      from app_feedback f
      left join auth.users u on u.id = f.user_id
      left join profiles p on p.id = f.user_id
     where p_status is null or f.status = p_status
     order by f.created_at asc
     limit 200;
end;
$function$;

-- app_rating_summary() · may call: authenticated, service_role
CREATE OR REPLACE FUNCTION public.app_rating_summary()
 RETURNS TABLE(ratings bigint, average numeric, one bigint, two bigint, three bigint, four bigint, five bigint)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
begin
  if not is_admin(auth.uid()) then
    raise exception 'admin only' using errcode = '42501';
  end if;
  return query
    with latest as (
      select distinct on (coalesce(user_id::text, id::text)) stars
        from app_feedback where kind = 'rating'
       order by coalesce(user_id::text, id::text), created_at desc
    )
    select count(*), round(avg(stars)::numeric, 2),
           count(*) filter (where stars = 1), count(*) filter (where stars = 2), count(*) filter (where stars = 3),
           count(*) filter (where stars = 4), count(*) filter (where stars = 5)
      from latest;
end;
$function$;

-- apply_agreed_grade(p_route_id text) · may call: service_role
CREATE OR REPLACE FUNCTION public.apply_agreed_grade(p_route_id text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  r record; raw text; conv record; allowed text[];
begin
  select id, discipline, grade into r from routes where id = p_route_id;
  if not found then return; end if;

  allowed := case r.discipline
    when 'sport' then array['yds'] when 'trad' then array['yds'] when 'toprope' then array['yds']
    when 'bouldering' then array['v'] when 'ice' then array['wi', 'yds']
    when 'mixed' then array['m', 'yds'] when 'aid' then array['aid', 'yds']
    when 'scrambling' then array['class'] when 'hiking' then array['class']
    -- 0642: the two disciplines whose grades were never written back
    when 'alpine' then array['yds', 'class', 'wi', 'm', 'aid']
    when 'mountaineering' then array['class']
    else array[]::text[] end;
  if cardinality(allowed) = 0 then return; end if;

  -- The most recently APPROVED grade THIS DISCIPLINE'S SCALE ACCEPTS, as the owner approved it. Walking
  -- past a refused one (V3 on a sport route) keeps one answer for one set of standing approvals: reading
  -- the latest alone, the column depended on the order approvals had been made and taken back in.
  for raw in
    select btrim(coalesce(c.applied_value, c.value) #>> '{}')
      from contributions c
     where c.route_id = p_route_id and c.kind = 'field' and c.field = 'grade' and c.status = 'approved'
       and jsonb_typeof(coalesce(c.applied_value, c.value)) = 'string'
     order by c.reviewed_at desc nulls last, c.created_at desc
  loop
    continue when raw is null or raw = '';
    if r.grade is not distinct from raw then return; end if;

    select * into conv from picker_grade_num(raw);
    if conv.sys is null and r.discipline in ('alpine', 'mountaineering') and snow_grade_step(raw) is not null then
      -- 0642: a snow step has no picker number; the text is the grade, 0246 fills snow_grade_num, and on a Class
      -- row 0555 re-reads grade_num from the new text (none, for a snow step alone).
      update routes set grade = raw where id = p_route_id;
      return;
    end if;
    continue when conv.sys is null or conv.num is null or not (conv.sys = any (allowed));

    update routes set
      grade = raw, grade_system = conv.sys, grade_num = conv.num,
      ice_grade_num   = case when conv.sys = 'wi'  then conv.num else ice_grade_num end,
      mixed_grade_num = case when conv.sys = 'm'   then conv.num else mixed_grade_num end,
      aid_grade_num   = case when conv.sys = 'aid' then conv.num else aid_grade_num end
    where id = p_route_id;
    return;
  end loop;
end;
$function$;

-- apply_approved_area_field(p_area_id text, p_field text) · may call: service_role
CREATE OR REPLACE FUNCTION public.apply_approved_area_field(p_area_id text, p_field text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  a record; raw jsonb; txt text; num numeric; months smallint[]; plat double precision; plng double precision; pname text;
begin
  if p_field not in ('blurb','approach','approach_min','parking_note','parking_pin','rock','aspect','season_months','elevation_ft') then return; end if;
  select * into a from areas where id = p_area_id;
  if not found then return; end if;

  -- The latest approved row for this area and field; the owner's adjusted value wins over the
  -- climber's when one was given.
  select coalesce(c.applied_value, c.value) into raw
    from contributions c
   where c.area_id = p_area_id and c.route_id is null and c.kind = 'field' and c.field = p_field
     and c.status = 'approved'
   order by c.reviewed_at desc nulls last, c.created_at desc
   limit 1;
  if raw is null then return; end if;

  -- Validate against the column's own rules and write. A value the column would refuse is left
  -- alone rather than raised: the approval stands in the ledger, the page is unchanged, and the
  -- owner can see the row in Your contributions / the queue history.
  if p_field in ('blurb','approach','parking_note','rock','aspect') then
    if jsonb_typeof(raw) <> 'string' then return; end if;
    txt := btrim(raw #>> '{}');
    if p_field = 'blurb'        and char_length(txt) not between 20 and 1500 then return; end if;
    if p_field = 'approach'     and char_length(txt) not between 1 and 600 then return; end if;
    if p_field = 'parking_note' and char_length(txt) not between 5 and 400 then return; end if;
    if p_field = 'rock'         and char_length(txt) not between 1 and 40 then return; end if;
    if p_field = 'aspect'       and txt not in ('N','NE','E','SE','S','SW','W','NW','varies') then return; end if;
    if p_field = 'blurb'        then update areas set blurb = txt where id = p_area_id and blurb is distinct from txt; end if;
    if p_field = 'approach'     then update areas set approach = txt where id = p_area_id and approach is distinct from txt; end if;
    if p_field = 'parking_note' then update areas set parking_note = txt where id = p_area_id and parking_note is distinct from txt; end if;
    if p_field = 'rock'         then update areas set rock = txt, rock_basis = 'stated' where id = p_area_id and rock is distinct from txt; end if;
    if p_field = 'aspect'       then update areas set aspect = txt where id = p_area_id and aspect is distinct from txt; end if;
  elsif p_field = 'parking_pin' then
    if jsonb_typeof(raw) <> 'object' or jsonb_typeof(raw->'lat') <> 'number' or jsonb_typeof(raw->'lng') <> 'number' then return; end if;
    plat := (raw->>'lat')::double precision;
    plng := (raw->>'lng')::double precision;
    if plat not between -90 and 90 or plng not between -180 and 180 or plat = 0 or plng = 0 then return; end if;
    pname := case when jsonb_typeof(raw->'name') = 'string' then nullif(btrim(raw->>'name'), '') end;
    if pname is not null and char_length(pname) > 60 then return; end if;
    pname := coalesce(pname, a.parking_name, 'Parking');
    update areas set parking_lat = plat, parking_lng = plng, parking_name = pname
     where id = p_area_id
       and (parking_lat is distinct from plat or parking_lng is distinct from plng or parking_name is distinct from pname);
  elsif p_field = 'approach_min' then
    if jsonb_typeof(raw) = 'number' then num := (raw #>> '{}')::numeric;
    elsif jsonb_typeof(raw) = 'string' and btrim(raw #>> '{}') ~ '^\d{1,4}$' then num := (btrim(raw #>> '{}'))::numeric;
    else return; end if;
    if num < 1 or num > 600 then return; end if;
    update areas set approach_min = num::int where id = p_area_id and approach_min is distinct from num::int;
  elsif p_field = 'elevation_ft' then
    -- whole feet, below sea level to just over Everest (the sheet converts metres first)
    if jsonb_typeof(raw) = 'number' then num := (raw #>> '{}')::numeric;
    elsif jsonb_typeof(raw) = 'string' and btrim(raw #>> '{}') ~ '^-?\d{1,5}$' then num := (btrim(raw #>> '{}'))::numeric;
    else return; end if;
    if num < -300 or num > 29100 then return; end if;
    update areas set elevation_ft = round(num)::int where id = p_area_id and elevation_ft is distinct from round(num)::int;
  elsif p_field = 'season_months' then
    if jsonb_typeof(raw) <> 'array' then return; end if;
    select array_agg(x order by x) into months
      from (select distinct (e #>> '{}')::smallint as x from jsonb_array_elements(raw) e where jsonb_typeof(e) = 'number') s;
    if months is null or not months_ok(months) then return; end if;
    update areas set season_months = months where id = p_area_id and season_months is distinct from months;
  end if;
end;
$function$;

-- apply_approved_route_field(p_route_id text, p_field text) · may call: service_role
CREATE OR REPLACE FUNCTION public.apply_approved_route_field(p_route_id text, p_field text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare col text; raw jsonb; val jsonb;
begin
  col := _route_field_column(p_field);
  if col is null then return; end if;
  -- The LATEST approved value the column ACCEPTS. Walking past one the column refuses (a CHECK) keeps one
  -- answer for one set of standing approvals, whatever order they were made and taken back in.
  for raw in
    select coalesce(c.applied_value, c.value)
      from contributions c
     where c.route_id = p_route_id and c.kind = 'field' and c.field = p_field and c.status = 'approved'
     order by c.reviewed_at desc nulls last, c.created_at desc
  loop
    val := _route_field_to_column(p_field, raw);
    continue when val is null;
    perform _write_route_column(p_route_id, col, val);
    exit when _route_column_value(p_route_id, col) is not distinct from val;
  end loop;
end;
$function$;

-- apply_route_base_consensus(p_route_id text) · may call: service_role
CREATE OR REPLACE FUNCTION public.apply_route_base_consensus(p_route_id text)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  top    record;
  total  integer;
  wps    jsonb;
  idx    integer := null;
  i      integer := 0;
  wp     jsonb;
  old    jsonb := null;
  d      double precision := null;
  upd    jsonb;
  locked boolean;
begin
  select * into top from route_base_spots(p_route_id) limit 1;
  if not found or not top.confirmed then return 'unconfirmed'; end if;
  select count(*) into total from route_base_checkins where route_id = p_route_id;

  select waypoints into wps from routes where id = p_route_id for update;
  if not found then return 'no_route'; end if;
  if wps is null or jsonb_typeof(wps) <> 'array' then wps := '[]'::jsonb; end if;

  -- The route's own Base pin: the first Base-typed waypoint; one with no coordinate is filled in.
  for wp in select * from jsonb_array_elements(wps) loop
    if route_base_wp_type(wp->>'type') then idx := i; old := wp; exit; end if;
    i := i + 1;
  end loop;
  if old is not null and (old->>'lat') ~ '^-?[0-9]+(\.[0-9]+)?$' and (old->>'lng') ~ '^-?[0-9]+(\.[0-9]+)?$' then
    d := base_checkin_dist_m(top.lat, top.lng, (old->>'lat')::double precision, (old->>'lng')::double precision);
  end if;

  -- 0672: the owner locked these pins, so a check-in never moves them (0641); a different spot is the owner's call.
  locked := route_field_level(p_route_id, 'waypoints') = 'high';
  if locked and d is not null and d <= 25 then return 'agrees'; end if;

  if locked or (d is not null and d > 200) then
    -- A different place, not a correction: the owner decides. Logged once per distinct spot.
    if not exists (select 1 from route_base_pin_changes x where x.route_id = p_route_id and x.action = 'held'
                     and base_checkin_dist_m(x.lat, x.lng, top.lat, top.lng) <= 5 and x.climbers = top.n) then
      insert into route_base_pin_changes (route_id, action, climbers, total, lat, lng, moved_m, previous)
      values (p_route_id, 'held', top.n, total, top.lat, top.lng,
              case when d is null then null else round(d::numeric, 1) end, old);
    end if;
    return 'held';
  end if;

  if idx is null then
    upd := wps || jsonb_build_array(jsonb_build_object('type', 'Base', 'name', 'Base of the climb',
             'lat', top.lat, 'lng', top.lng, 'distMi', null, 'checkedIn', top.n));
  else
    wp := old || jsonb_build_object('lat', top.lat, 'lng', top.lng, 'checkedIn', top.n);
    if d is null or d > 25 then wp := wp - 'elev' - 'elevFt'; end if;
    if d is not null and d <= 0.5 and (old->>'checkedIn') = top.n::text then return 'unchanged'; end if;
    upd := jsonb_set(wps, array[idx::text], wp);
  end if;
  update routes set waypoints = upd where id = p_route_id;
  if d is null or d > 0.5 then
    insert into route_base_pin_changes (route_id, action, climbers, total, lat, lng, moved_m, previous)
    values (p_route_id, case when d is null then 'placed' else 'moved' end, top.n, total, top.lat, top.lng,
            case when d is null then null else round(d::numeric, 1) end, old);
  end if;
  return case when d is null then 'placed' else 'moved' end;
end;
$function$;

-- approve_field_contribution(p_id uuid, p_value jsonb, p_also uuid[]) · may call: authenticated, service_role
CREATE OR REPLACE FUNCTION public.approve_field_contribution(p_id uuid, p_value jsonb DEFAULT NULL::jsonb, p_also uuid[] DEFAULT '{}'::uuid[])
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  uid uuid := auth.uid();
  c   contributions%rowtype;
  ids uuid[];
  who uuid;
  r   record;
  is_area boolean;
  place text;
  flabel text;
begin
  if not can_review(uid) then raise exception 'only ClimbMatch Safety can approve a route edit' using errcode = '42501'; end if;  -- 0530: a reviewer too
  select * into c from contributions where id = p_id for update;
  if not found then raise exception 'no contribution with id %', p_id; end if;
  is_area := c.area_id is not null and c.route_id is null;
  if c.kind <> 'field' or c.field is null or (c.route_id is null and not is_area) then raise exception 'contribution % is not a field edit', p_id; end if;
  if c.status <> 'pending' then raise exception 'contribution % is already %', p_id, c.status; end if;
  if is_area then
    if c.field not in ('blurb','approach','approach_min','parking_note','parking_pin','rock','aspect','season_months','elevation_ft') then raise exception 'unknown area field: %', c.field; end if;
  else
    if not exists (select 1 from contribution_fields where form_key = c.field) then raise exception 'unknown field: %', c.field; end if;
  end if;
  if p_value is not null and length(p_value::text) > 20000 then raise exception 'the approved value is too long'; end if;

  select coalesce(array_agg(x.id), '{}') into ids
    from contributions x
   where x.id = any (coalesce(p_also, '{}')) and x.id <> c.id and x.status = 'pending'
     and x.kind = 'field' and x.route_id is not distinct from c.route_id and x.area_id is not distinct from c.area_id and x.field = c.field;
  ids := array_prepend(c.id, ids);

  -- (a) 0641
  if (not is_admin(uid) or _is_review_bot(uid))
     and (exists (select 1 from contributions x where x.id = any (ids) and x.challenges_lock)
          or (not is_area and route_field_level(c.route_id, c.field) = 'high')) then
    raise exception 'this edit corrects a detail that is locked; only the owner approves one'
      using errcode = '42501';
  end if;

  update contributions
     set status = 'approved', reviewed_by = uid,
         reviewed_at = case when id = c.id then now() else now() - interval '1 millisecond' end,   -- (b) 0641
         review_note = null,
         applied_value = case when p_value is not null and p_value is distinct from value then p_value end
   where id = any (ids);

  if not is_area then
    insert into route_field_confidence (route_id, field, level, reason, set_by, set_at)
    values (c.route_id, c.field, 'high', 'Approved by ClimbMatch', uid, now())
    on conflict (route_id, field) do update
      set level = 'high', reason = excluded.reason, set_by = excluded.set_by, set_at = excluded.set_at;
  end if;

  place  := case when is_area then coalesce((select name from areas where id = c.area_id), 'an area')
                 else coalesce((select name from routes where id = c.route_id), 'a route') end;
  flabel := case when is_area then area_field_label(c.field)
                 else coalesce((select label from contribution_fields where form_key = c.field), c.field) end;

  for r in select x.id, x.contributor from contributions x where x.id = any (ids) loop
    who := _contributor_uuid(r.contributor);
    insert into moderation_actions (actor, action, target_kind, target_id, target_owner, note)
    values (uid, 'approve_contribution', 'contribution', r.id::text, who,
            coalesce(c.route_id, c.area_id) || '/' || c.field || case when p_value is not null then ' (edited)' else '' end);
  end loop;
  for who in select distinct _contributor_uuid(x.contributor) from contributions x where x.id = any (ids) loop
    perform _notify(who, 'contribution_approved', case when is_area then 'Your area edit is live' else 'Your route edit is live' end,
      'Thanks — your edit to ' || flabel || ' on ' || place ||
      case when p_value is not null then ' was applied with a small adjustment.' else ' was checked and applied.' end,
      case when is_area then jsonb_build_object('area', c.area_id, 'field', c.field)
           else jsonb_build_object('route', c.route_id, 'field', c.field) end);
  end loop;
end;
$function$;

-- approve_new_area(p_contribution_id uuid) · may call: authenticated, service_role
CREATE OR REPLACE FUNCTION public.approve_new_area(p_contribution_id uuid)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  c      contributions;
  par    areas;
  nm     text;
  typ    text;
  la     double precision;
  ln     double precision;
  base   text;
  new_id text;
  n      int := 1;
begin
  if not is_admin(auth.uid()) then
    raise exception 'only an admin can approve an area proposal';
  end if;
  select * into c from contributions where id = p_contribution_id;
  if c.id is null then
    raise exception 'no contribution with id %', p_contribution_id;
  end if;
  if c.kind <> 'new_area' then
    raise exception 'contribution % is kind %, not new_area', p_contribution_id, c.kind;
  end if;
  if c.status <> 'pending' then
    raise exception 'contribution % is already %', p_contribution_id, c.status;
  end if;
  select * into par from areas where id = c.area_id;
  if par.id is null then
    raise exception 'this proposal names no parent area that exists (%)', coalesce(c.area_id, 'none');
  end if;
  if par.area_type in ('world', 'country') then
    raise exception 'a new area goes inside a state or below, not directly under %', par.name;
  end if;
  if exists (select 1 from routes where area_id = par.id) then
    raise exception '% holds climbs itself, so it cannot hold sub-areas too', par.name;
  end if;

  nm := btrim(coalesce(c.value ->> 'name', ''));
  if nm = '' or length(nm) > 120 then
    raise exception 'an area name must be 1 to 120 characters';
  end if;
  typ := coalesce(nullif(c.value ->> 'areaType', ''), 'crag');
  if typ not in ('crag', 'peak', 'region') then
    raise exception 'area type % is not one of crag, peak, region', typ;
  end if;
  begin
    la := nullif(c.value ->> 'lat', '')::double precision;
    ln := nullif(c.value ->> 'lng', '')::double precision;
  exception when others then
    la := null; ln := null;
  end;
  if la is null or ln is null or la not between -90 and 90 or ln not between -180 and 180 then
    la := null; ln := null;
  end if;

  -- Ids are `<state prefix>_<slug>`, as the imported catalog's are; a clash gets a number.
  base := split_part(par.id, '_', 1) || '_' || coalesce(nullif(route_slug(nm), ''), 'area');
  new_id := base;
  while exists (select 1 from areas where id = new_id) loop
    n := n + 1;
    new_id := base || '_' || n;
  end loop;

  insert into areas (id, name, parent_id, area_type, region, lat, lng, blurb, coords_approx)
  values (new_id, nm, par.id, typ, coalesce(par.region, par.name), la, ln,
          nullif(btrim(coalesce(c.value ->> 'description', '')), ''), false);

  update contributions
     set status = 'approved', reviewed_by = auth.uid(), reviewed_at = now()
   where id = p_contribution_id;
  return new_id;
end $function$;

-- approve_new_route(p_contribution_id uuid, p_grade_num numeric) · may call: authenticated, service_role
CREATE OR REPLACE FUNCTION public.approve_new_route(p_contribution_id uuid, p_grade_num numeric DEFAULT NULL::numeric)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  c        contributions;
  v        jsonb;
  nm       text;
  a_id     text;
  base_id  text;
  new_id   text;
  n        int := 2;
begin
  if not is_admin(auth.uid()) then
    raise exception 'only an admin can approve a route proposal';
  end if;

  select * into c from contributions where id = p_contribution_id;
  if c.id is null then
    raise exception 'no contribution with id %', p_contribution_id;
  end if;
  if c.kind <> 'new_route' then
    raise exception 'contribution % is kind %, not new_route', p_contribution_id, c.kind;
  end if;
  if c.status <> 'pending' then
    raise exception 'contribution % is already %', p_contribution_id, c.status;
  end if;

  v  := coalesce(c.value, '{}'::jsonb);
  nm := btrim(coalesce(v->>'name',''));
  if nm = '' then
    raise exception 'proposal % carries no route name', p_contribution_id;
  end if;

  a_id := c.area_id;
  if a_id is null then
    raise exception 'proposal % names no area, so it cannot be filed anywhere', p_contribution_id;
  end if;
  if not exists (select 1 from areas where id = a_id) then
    raise exception 'proposal % points at area %, which does not exist', p_contribution_id, a_id;
  end if;

  -- `(area_id, name)` is the identity that actually means "the same climb" — the same test
  -- load-state.mjs preflights on. Refuse rather than mint a near-duplicate.
  if exists (
    select 1 from routes r
     where r.area_id = a_id and lower(btrim(r.name)) = lower(nm)
  ) then
    raise exception 'area % already holds a route named % — resolve that duplicate before approving', a_id, nm;
  end if;

  base_id := a_id || '_' || route_slug(nm);
  if base_id = a_id || '_' then
    raise exception 'route name % slugifies to nothing usable', nm;
  end if;
  new_id := base_id;
  -- Only fires on a genuine id clash with a DIFFERENT climb (same slug, different name).
  while exists (select 1 from routes where id = new_id) loop
    new_id := base_id || '_' || n;
    n := n + 1;
    if n > 50 then
      raise exception 'could not mint a free id from %', base_id;
    end if;
  end loop;

  insert into routes (
    id, area_id, name, classic, auto_generated,
    grade, grade_num, discipline, pitches,
    length_m, gain_ft, loss_ft, dist_km,
    aspect, approach, season, commitment, descent_text, fa, beta,
    rappels, turnaround, comms,
    features, hazards, gear,
    prot_rating, start_type, landing, pads, rock, crux,
    overview, face, rope_type, rope_note, ascender, what_to_bring, watch_out, obj_haz,
    best_season, outing_shape, rappel_count_note, alpine_draws, rack,
    pitch_detail,
    road, access, timing,
    itinerary,
    ffa, fwa, alt_names, variations, high_point_ft, sun, pro_tips,
    location, bolts, anchor, fixed_gear, rock_quality, wet, rope_length_m,
    rock_grade, ice_grade, alpine_grade, max_angle,
    rack_items,
    extra_facts,
    verif
  ) values (
    new_id, a_id, nm, false, false,
    nullif(btrim(coalesce(v->>'grade','')),''),
    -- from 0128. Both finder RPCs (0018/0019) rank and filter on this column, so a null
    -- sorts a community route behind all ~205k catalog routes under either grade sort.
    p_grade_num,
    nullif(btrim(coalesce(v->>'discipline','')),''),
    proposal_num(v->>'pitchCount')::int,
    -- the form asks for height in FEET (its own local preview does routeFt = height), so
    -- length_m is a conversion, not a copy. Same for dist: the form asks in MILES.
    round(proposal_num(v->>'length') * 0.3048)::int,
    proposal_num(v->>'gain')::int,
    proposal_num(v->>'loss')::int,
    round(proposal_num(v->>'dist') * 1.609344, 3),
    nullif(btrim(coalesce(v->>'aspect','')),''),
    nullif(btrim(coalesce(v->>'approach','')),''),
    nullif(btrim(coalesce(v->>'season','')),''),
    nullif(btrim(coalesce(v->>'commit','')),''),
    nullif(btrim(coalesce(v->>'descentText','')),''),
    nullif(btrim(coalesce(v->>'fa','')),''),
    nullif(btrim(coalesce(v->>'beta','')),''),
    nullif(btrim(coalesce(v->>'rap','')),''),
    nullif(btrim(coalesce(v->>'turn','')),''),
    nullif(btrim(coalesce(v->>'comms','')),''),
    case when jsonb_typeof(v->'style') = 'array'
      then (select array_agg(x) from jsonb_array_elements_text(v->'style') x) end,
    case when jsonb_typeof(v->'haz') = 'array'
      then (select array_agg(x) from jsonb_array_elements_text(v->'haz') x) end,
    case when jsonb_typeof(v->'gear') in ('object','array') then v->'gear' end,
    -- from 0132. The six the form has always collected and could never store. Four of them
    -- (prot_rating, start_type, landing, pads) already render in the TECH STATS tiles.
    -- `pads` is the only integer — it is printed straight into a tile as a count.
    nullif(btrim(coalesce(v->>'protRating','')),''),
    nullif(btrim(coalesce(v->>'startType','')),''),
    nullif(btrim(coalesce(v->>'landing','')),''),
    proposal_num(v->>'pads')::int,
    nullif(btrim(coalesce(v->>'rock','')),''),
    nullif(btrim(coalesce(v->>'crux','')),''),
    -- The eight the form has offered since #862/#877 and approval silently dropped.
    -- Five are text; what_to_bring / watch_out / obj_haz are JSONB arrays, built by the form's
    -- linesOf() helper, so they are passed through only when they really are arrays -- the same
    -- guard the gear/features/hazards values above use.
    nullif(btrim(coalesce(v->>'overview','')),''),
    nullif(btrim(coalesce(v->>'face','')),''),
    nullif(btrim(coalesce(v->>'ropeType','')),''),
    nullif(btrim(coalesce(v->>'ropeNote','')),''),
    nullif(btrim(coalesce(v->>'ascender','')),''),
    case when jsonb_typeof(v->'whatToBring') = 'array' then v->'whatToBring' end,
    case when jsonb_typeof(v->'watchOut')    = 'array' then v->'watchOut' end,
    case when jsonb_typeof(v->'objHaz')      = 'array' then v->'objHaz' end,
    -- Five more the form now asks for.
    nullif(btrim(coalesce(v->>'bestSeason','')),''),
    -- outing_shape is a VOCABULARY the app computes with, not prose: 'outback' means round
    -- trip = 2 x dist_km, while 'loop' and 'point' mean doubling is wrong. Anything outside
    -- the three known values becomes NULL rather than a string the distance maths would
    -- silently mis-read; NULL is already the documented "not established" state (0087).
    case when v->>'outingShape' in ('outback','loop','point') then v->>'outingShape' end,
    nullif(btrim(coalesce(v->>'rappelCountNote','')),''),
    proposal_num(v->>'alpineDraws')::int,
    -- rack is text[], unlike what_to_bring/watch_out/obj_haz which are jsonb, so the jsonb
    -- array the form builds is unnested into a real array rather than passed through.
    case when jsonb_typeof(v->'rack') = 'array'
      then (select array_agg(x) from jsonb_array_elements_text(v->'rack') x) end,
    -- The pitch/stage table, built row by row in the form. Passed through only when it really
    -- is an array, like the other jsonb columns. The builder drops empty rows and empty keys
    -- before submitting, so this cannot land [{"pitch":"","grade":""}] and make a route look
    -- documented when nothing was typed.
    --
    -- NOTE it does NOT touch `pitches`. On a walk-up these entries are STAGES rather than roped
    -- pitches, so deriving the count from the row count would overstate almost every scramble
    -- in the catalog.
    case when jsonb_typeof(v->'pitchDetail') = 'array' then v->'pitchDetail' end,
    -- The three jsonb OBJECTS a climber can now fill in at creation time. Passed through only
    -- when they really are objects, the same guard the array columns above use. The form emits
    -- null rather than {} when nothing was typed, so an empty object cannot land here and make
    -- a route look documented.
    --
    -- The SUB-KEYS are not validated here on purpose. They come from lib/objKeys.js, which is
    -- the single list SuggestFix and AddRoute both render, so the canonical spelling is settled
    -- at the form rather than re-litigated in SQL — `access` in particular has two land-manager
    -- spellings and only one is what the panel reads first. Re-checking them here would be a
    -- second source of truth for the same fact.
    case when jsonb_typeof(v->'road')   = 'object' then v->'road'   end,
    case when jsonb_typeof(v->'access') = 'object' then v->'access' end,
    case when jsonb_typeof(v->'timing') = 'object' then v->'timing' end,
    -- The day-by-day plan. An OBJECT ({days:[...]}), not an array, unlike pitch_detail —
    -- itinDraftToStructured also carries `cal` and `totalNote` alongside the days.
    --
    -- The form emits null rather than {days:[]} when the builder was left untouched, because
    -- itinDraftToStructured already drops days with nothing in them. An empty object here would
    -- read as a documented plan that happens to have no days, which is not the same claim as
    -- having no plan.
    case when jsonb_typeof(v->'itinerary') = 'object' then v->'itinerary' end,
    -- The seven that became editable on the route page in 0317 (first free / first winter ascent,
    -- alternative names, variations, high point, sun, pro tips) and that add-a-climb now asks for,
    -- so a climber who proposes a route is not asked less than one who corrects it. Same shapes
    -- as the edit sheet writes: alt_names is text[] (unnested like rack), variations and pro_tips
    -- are jsonb string arrays (passed through like what_to_bring), high_point_ft is FEET — the
    -- form converts from the climber's units before submitting, exactly as it does for gain.
    nullif(btrim(coalesce(v->>'ffa','')),''),
    nullif(btrim(coalesce(v->>'fwa','')),''),
    case when jsonb_typeof(v->'altNames') = 'array'
      then (select array_agg(x) from jsonb_array_elements_text(v->'altNames') x) end,
    case when jsonb_typeof(v->'variations') = 'array' then v->'variations' end,
    round(proposal_num(v->>'highPointFt'))::int,
    nullif(btrim(coalesce(v->>'sun','')),''),
    case when jsonb_typeof(v->'proTips') = 'array' then v->'proTips' end,
    -- 0352: the eleven the edit sheet takes per discipline and add-a-climb now asks too
    -- (check:add-route-fields 3b). Each text value is kept only when it fits the column's own
    -- CHECK (anchor 1-80, location / fixed_gear / rock_quality / wet 1-160): a value that would
    -- violate it becomes NULL rather than failing the whole approval. The form caps the same
    -- lengths, so this only matters for a hand-made proposal. Numbers go through proposal_num,
    -- and bolts is held to its own 0-500 CHECK.
    case when char_length(btrim(coalesce(v->>'location',''))) between 1 and 160 then btrim(v->>'location') end,
    case when proposal_num(v->>'bolts') between 0 and 500 then round(proposal_num(v->>'bolts'))::int end,
    case when char_length(btrim(coalesce(v->>'anchor',''))) between 1 and 80 then btrim(v->>'anchor') end,
    case when char_length(btrim(coalesce(v->>'fixedGear',''))) between 1 and 160 then btrim(v->>'fixedGear') end,
    case when char_length(btrim(coalesce(v->>'rockQuality',''))) between 1 and 160 then btrim(v->>'rockQuality') end,
    case when char_length(btrim(coalesce(v->>'wet',''))) between 1 and 160 then btrim(v->>'wet') end,
    round(proposal_num(v->>'ropeLen'))::int,
    nullif(btrim(coalesce(v->>'rockGrade','')),''),
    nullif(btrim(coalesce(v->>'iceGrade','')),''),
    nullif(btrim(coalesce(v->>'alpineGrade','')),''),
    round(proposal_num(v->>'angle'))::int,
    -- rack_items (0384): the counted rack as rows, the shape the RACK card reads
    -- ([{item, qty, sizes?}], 0247). The form's steppers build it; a row without a text item
    -- is dropped, and an empty list stores NULL ("no rack stated"), never [].
    (select jsonb_agg(e) from jsonb_array_elements(case when jsonb_typeof(v->'rackItems') = 'array' then v->'rackItems' else '[]'::jsonb end) e
      where jsonb_typeof(e) = 'object' and jsonb_typeof(e->'item') = 'string' and btrim(e->>'item') <> ''),
    -- extra_facts (0461): the climber's own "Other details" rows, [{label, value}], for a fact this
    -- discipline has no field for. Kept only as label/value STRINGS, trimmed, both non-empty, and held
    -- to the column's own CHECK (at most 20 rows, label 1-60, value 1-300) so an odd proposal stores
    -- fewer rows rather than failing the approval. None left stores NULL, never [].
    (select jsonb_agg(jsonb_build_object('label', btrim(e->>'label'), 'value', btrim(e->>'value')) order by o)
       from jsonb_array_elements(case when jsonb_typeof(v->'extraFacts') = 'array' then v->'extraFacts' else '[]'::jsonb end) with ordinality as x(e, o)
      where o <= 20 and jsonb_typeof(e) = 'object'
        and jsonb_typeof(e->'label') = 'string' and char_length(btrim(e->>'label')) between 1 and 60
        and jsonb_typeof(e->'value') = 'string' and char_length(btrim(e->>'value')) between 1 and 300),
    jsonb_build_object(
      'community_submitted', true,
      'contribution_id',     p_contribution_id,
      'submitted_by',        c.contributor,
      'approved_by',         auth.uid(),
      'approved_at',         now(),
      -- verbatim, so anything with no column of its own is not lost on approval. With the six
      -- above now stored, `rockStyle` is the only form key left with no column — deliberately,
      -- since `discipline` already carries that fact (0132 explains why a second home for it
      -- would be a second source of truth).
      'proposal',            v
    )
  );

  update contributions
     set status = 'approved', reviewed_by = auth.uid(), reviewed_at = now()
   where id = p_contribution_id;

  -- route_count is maintained by the existing trigger on `routes`, so every ancestor of
  -- a_id updates itself. Do NOT recount by hand here.
  return new_id;
end $function$;

-- approve_system_incident(p_id uuid) · may call: authenticated, service_role
CREATE OR REPLACE FUNCTION public.approve_system_incident(p_id uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
begin
  if not is_owner() then raise exception 'only the owner can approve a fix' using errcode = '42501'; end if;
  update system_incidents
     set approved_at = now(), approved_by = auth.uid(), state = 'approved', updated_at = now(),
         steps = steps || jsonb_build_array(jsonb_build_object('step', 'approved', 'at', now()))
   where id = p_id and state = 'waiting_owner' and resolved_at is null;
  if not found then raise exception 'that fix is not waiting for approval'; end if;
end; $function$;

-- are_friends(a uuid, b uuid) · may call: service_role
CREATE OR REPLACE FUNCTION public.are_friends(a uuid, b uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select a is not null and b is not null and exists (
    select 1 from connections c
     where c.status = 'accepted'
       and least(c.requester, c.addressee) = least(a, b)
       and greatest(c.requester, c.addressee) = greatest(a, b));
$function$;

-- area_children_disc_counts(aid text) · may call: anon, authenticated, service_role
CREATE OR REPLACE FUNCTION public.area_children_disc_counts(aid text)
 RETURNS jsonb
 LANGUAGE sql
 STABLE
 SET search_path TO 'public', 'pg_temp'
AS $function$
  -- The children exactly as the page lists them (useAreaChildren: parent_id = aid), by the indexed parent_id
  -- rather than an ltree scan: 7-12 ms warm for Colorado's 101 children, against 17 ms by path.
  with kids as (
    select c.id from areas c where c.parent_id = aid
  ),
  g as materialized (
    select x.child, x.disc, sum(x.n) as n
      from (select r.area_id as child, r.disc, r.n from area_route_rollup r join kids on kids.id = r.area_id
            union all
            select s.area_id, s.disc, s.n from area_subtree_rollup s join kids on kids.id = s.area_id) x
     where x.disc <> ''
     group by 1, 2
    having sum(x.n) > 0
  )
  select coalesce(jsonb_object_agg(child, counts), '{}'::jsonb)
    from (select child, jsonb_object_agg(disc, n) as counts from g group by child) q;
$function$;

-- area_children_grade_counts(aid text) · may call: anon, authenticated, service_role
CREATE OR REPLACE FUNCTION public.area_children_grade_counts(aid text)
 RETURNS jsonb
 LANGUAGE sql
 STABLE
 SET search_path TO 'public', 'pg_temp'
AS $function$
  with root as (
    select path from areas where id = aid
  ),
  kids as (
    select c.id from areas c, root
     where c.path <@ root.path and nlevel(c.path) = nlevel(root.path) + 1
  ),
  g as materialized (
    select x.child, x.sys, x.b, sum(x.n) as n
      from (select r.area_id as child, r.sys, r.b, r.n from area_route_rollup r join kids on kids.id = r.area_id
            union all
            select s.area_id, s.sys, s.b, s.n from area_subtree_rollup s join kids on kids.id = s.area_id) x
     where x.b <> -32768 and x.sys <> ''
     group by 1, 2, 3
  )
  select coalesce(jsonb_object_agg(child, rows), '{}'::jsonb)
    from (
      select child, jsonb_agg(jsonb_build_object('sys', sys, 'bucket', b, 'n', n) order by sys, b) as rows
        from g
       group by child
    ) q;
$function$;

-- area_classics(p_area_id text, p_limit integer) · may call: anon, authenticated, public, service_role
CREATE OR REPLACE FUNCTION public.area_classics(p_area_id text, p_limit integer DEFAULT 500)
 RETURNS TABLE(id text, name text, area_id text, area_name text, grade text, grade_system text, rock_grade text, ice_grade text, alpine_grade text, commitment text, discipline text, pitches integer, stars numeric, guide_stars integer, classic boolean, total bigint)
 LANGUAGE plpgsql
 STABLE
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  root_path areas.path%type;
  root_type areas.area_type%type;
  lim integer := least(greatest(p_limit, 1), 1000);  -- 0393's clamp, as written there
begin
  select a.path, a.area_type into root_path, root_type from areas a where a.id = p_area_id;
  if root_path is null then return; end if;

  if coalesce(root_type, '') = 'state' then
    -- A STATE's page lists its top climbs (the `state_classics` slug, at most ~100), not its thousands of classics.
    return query
      select r.id, r.name, r.area_id, a.name, r.grade, r.grade_system, r.rock_grade, r.ice_grade, r.alpine_grade, r.commitment, r.discipline,
             r.pitches, r.stars, r.guide_stars, r.classic, count(*) over ()
        from routes r
        join areas a on a.id = r.area_id
       where r.classic
         and r.lists @> '{state_classics}'::text[]
         and a.path <@ root_path
       order by coalesce(r.classic_score, r.guide_stars, r.stars) desc nulls last,
                r.guide_stars desc nulls last, r.stars desc nulls last, r.name
       limit lim;
  else
    return query
      select r.id, r.name, r.area_id, a.name, r.grade, r.grade_system, r.rock_grade, r.ice_grade, r.alpine_grade, r.commitment, r.discipline,
             r.pitches, r.stars, r.guide_stars, r.classic, count(*) over ()
        from routes r
        join areas a on a.id = r.area_id
       where r.classic
         and a.path <@ root_path
       order by (r.lists is not null and r.lists @> '{state_classics}'::text[]) desc,
                coalesce(r.classic_score, r.guide_stars, r.stars) desc nulls last,
                r.guide_stars desc nulls last, r.stars desc nulls last, r.name
       limit lim;
  end if;
end $function$;

-- area_climb_stats(aid text) · may call: anon, authenticated, public, service_role
CREATE OR REPLACE FUNCTION public.area_climb_stats(aid text)
 RETURNS jsonb
 LANGUAGE sql
 STABLE
 SET search_path TO 'public', 'pg_temp'
AS $function$
  with g as materialized (
    select nullif(x.disc, '') as discipline,
           nullif(x.sys, '') as grade_system,
           nullif(x.b, -32768) as b,
           sum(x.n) as n
      from (select disc, sys, b, n from area_route_rollup where area_id = aid
            union all
            select disc, sys, b, n from area_subtree_rollup where area_id = aid) x
     where exists (select 1 from areas where id = aid)
     group by 1, 2, 3
  )
  select jsonb_build_object(
    'total',  coalesce((select sum(n) from g), 0),
    'graded', coalesce((select sum(n) from g where b is not null), 0),
    'by_disc', coalesce((
      select jsonb_agg(jsonb_build_object('disc', discipline, 'n', n) order by n desc, discipline)
        from (select discipline, sum(n) as n from g where discipline is not null group by 1) d
    ), '[]'::jsonb),
    'by_grade', coalesce((
      select jsonb_agg(jsonb_build_object('sys', grade_system, 'bucket', b, 'n', n) order by grade_system, b)
        from (select grade_system, b, sum(n) as n from g where b is not null group by 1, 2) q
    ), '[]'::jsonb),
    'by_grade_disc', coalesce((
      select jsonb_agg(jsonb_build_object('disc', discipline, 'sys', grade_system, 'bucket', b, 'n', n) order by discipline, grade_system, b)
        from g where b is not null and grade_system is not null
    ), '[]'::jsonb)
  );
$function$;

-- area_field_label(p_field text) · may call: anon, authenticated, public, service_role
CREATE OR REPLACE FUNCTION public.area_field_label(p_field text)
 RETURNS text
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select case p_field
    when 'blurb' then 'About this area' when 'approach' then 'Walk in' when 'approach_min' then 'Walk-in time'
    when 'parking_note' then 'Drive & park' when 'parking_pin' then 'Parking pin' when 'rock' then 'Rock' when 'aspect' then 'Faces'
    when 'season_months' then 'Season' when 'elevation_ft' then 'Elevation' else p_field end;
$function$;

-- area_latest_reports(aid text, lim integer, days integer, disc text, since date, sort text, kind text) · may call: anon, authenticated, service_role
CREATE OR REPLACE FUNCTION public.area_latest_reports(aid text, lim integer DEFAULT 4, days integer DEFAULT 45, disc text DEFAULT NULL::text, since date DEFAULT NULL::date, sort text DEFAULT 'newest'::text, kind text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  with root as (
    select path from areas where id = aid
  ),
  under as (
    select l.id, l.route_id, l.user_id, l.date_climbed, l.created_at, l.cond_tags, l.notes,
           l.trip_report_visibility, r.discipline
      from climb_logs l
      join routes r on r.id = l.route_id
      join areas ra on ra.id = r.area_id
      cross join root
     where ra.path <@ root.path
       and l.moderation = 'visible'
  ),
  pub as (
    select id, route_id, user_id, date_climbed, created_at, discipline,
           case when coalesce(btrim(notes), '') <> '' then 'report' else 'log' end as kind
      from under
     where trip_report_visibility = 'public'
       and (coalesce(btrim(notes), '') <> '' or coalesce(array_length(cond_tags, 1), 0) > 0)
  ),
  matched as (
    select * from pub p
     -- Every argument is written with the function's name: `pub` has a column called `kind`, and a bare
     -- `kind` here is that COLUMN, so `p.kind = kind` was true of every row and the filter did nothing.
     where (area_latest_reports.disc is null or p.discipline = area_latest_reports.disc)
       and (area_latest_reports.since is null or p.date_climbed >= area_latest_reports.since)
       and (area_latest_reports.kind is null or p.kind = area_latest_reports.kind)
  ),
  latest as (
    select m.*,
           row_number() over (order by
             case when area_latest_reports.sort = 'oldest' then m.date_climbed end asc nulls last,
             case when area_latest_reports.sort = 'oldest' then m.created_at end asc,
             m.date_climbed desc nulls last, m.created_at desc, m.id) as rn
      from matched m
  ),
  page as (
    select * from latest where rn <= greatest(1, least(coalesce(area_latest_reports.lim, 4), 100))
  )
  select jsonb_build_object(
    'latest', coalesce((select jsonb_agg(x.id order by x.rn) from page x), '[]'::jsonb),
    'latest_refs', coalesce((
      select jsonb_agg(jsonb_build_object('id', x.id, 'route_id', x.route_id, 'user_id', x.user_id,
                                          'discipline', x.discipline, 'kind', x.kind)
                       order by x.rn)
        from page x
    ), '[]'::jsonb),
    'total', (select count(*) from matched),
    'total_all', (select count(*) from pub),
    'discs', coalesce((
      select jsonb_object_agg(d.discipline, d.n)
        from (select discipline, count(*) as n from pub where discipline is not null group by discipline) d
    ), '{}'::jsonb),
    'recent_tags', coalesce((
      select jsonb_agg(to_jsonb(cond_tags))
        from under
       where date_climbed >= current_date - greatest(1, least(coalesce(days, 45), 365))
         and coalesce(array_length(cond_tags, 1), 0) > 0
    ), '[]'::jsonb)
  );
$function$;

-- area_logged_months(aid text) · may call: anon, authenticated, service_role
CREATE OR REPLACE FUNCTION public.area_logged_months(aid text)
 RETURNS integer[]
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  with root as (
    select path from areas where id = aid
  ),
  m as (
    select extract(month from l.date_climbed)::int as mo, count(*)::int as n
      from climb_logs l
      join routes r on r.id = l.route_id
      join areas ra on ra.id = r.area_id
      cross join root
     where ra.path <@ root.path
       and l.moderation = 'visible'
       and l.date_climbed is not null
     group by 1
  )
  select array(
    select coalesce((select n from m where m.mo = g.mo), 0)
      from generate_series(1, 12) as g(mo)
     order by g.mo
  );
$function$;

-- area_photos(p_area_id text, p_limit integer) · may call: anon, authenticated, public, service_role
CREATE OR REPLACE FUNCTION public.area_photos(p_area_id text, p_limit integer DEFAULT 40)
 RETURNS jsonb
 LANGUAGE sql
 STABLE
 SET search_path TO 'public'
AS $function$
  with here as (select path from areas where id = p_area_id),
  ok as (select area_takes_photos(p_area_id) as place),
  pics as (
    select t.id::text as id, t.storage_path, null::text as url, t.alt, nullif(btrim(coalesce(t.caption, '')), '') as caption,
           t.route_id, r.name as route_name, t.area_id, a.name as area_name, t.created_at,
           coalesce(t.created_by = auth.uid(), false) as mine
      from topos t
      join areas a on a.id = t.area_id
      left join routes r on r.id = t.route_id
     where (select place from ok) and a.path <@ (select path from here)
       and (t.route_id is not null or t.area_photo)
    union all
    select c.id::text, null, c.value ->> 'url', nullif(c.value ->> 'alt', ''), nullif(btrim(coalesce(c.value ->> 'caption', '')), ''),
           c.route_id, r.name, r.area_id, a.name, c.created_at,
           coalesce(c.contributor = auth.uid()::text, false)
      from contributions c
      join routes r on r.id = c.route_id
      join areas a on a.id = r.area_id
     where (select place from ok) and c.kind = 'photo' and jsonb_typeof(c.value) = 'object'
       and coalesce(c.value ->> 'url', '') like 'https://%'
       and a.path <@ (select path from here)
  )
  select jsonb_build_object(
    'place', coalesce((select place from ok), false),
    'photos', coalesce((select jsonb_agg(to_jsonb(p) order by p.created_at desc)
                          from (select * from pics order by created_at desc limit least(greatest(p_limit, 1), 100)) p), '[]'::jsonb))
$function$;

-- area_point(aid text) · may call: anon, authenticated, public, service_role
CREATE OR REPLACE FUNCTION public.area_point(aid text)
 RETURNS TABLE(lat double precision, lng double precision)
 LANGUAGE sql
 STABLE
 SET search_path TO 'public', 'pg_temp'
AS $function$
  with a as (select id, path, lat, lng from public.areas where id = aid),
  own as (select a.lat, a.lng from a where a.lat is not null and a.lng is not null),
  kids as (
    select avg(d.lat) as lat, avg(d.lng) as lng
    from public.areas d, a
    where a.path is not null and d.path <@ a.path and d.id <> a.id and d.lat is not null and d.lng is not null
  ),
  up as (
    select p.lat, p.lng
    from public.areas p, a
    where a.path is not null and p.path @> a.path and p.id <> a.id and p.lat is not null and p.lng is not null
    order by nlevel(p.path) desc limit 1
  )
  select * from own
  union all select * from kids where kids.lat is not null and not exists (select 1 from own)
  union all select * from up where not exists (select 1 from own)
    and not exists (select 1 from kids where kids.lat is not null)
  limit 1;
$function$;

-- area_rollup_bucket(gsys text, gnum numeric) · may call: anon, authenticated, public, service_role
CREATE OR REPLACE FUNCTION public.area_rollup_bucket(gsys text, gnum numeric)
 RETURNS integer
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select case when gnum is not null and gsys is not null then floor(gnum)::integer else -32768 end;
$function$;

-- area_route_rollup_up() · may call: anon, authenticated, public, service_role
CREATE OR REPLACE FUNCTION public.area_route_rollup_up()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  p ltree;
begin
  if tg_op in ('UPDATE', 'DELETE') then
    select path into p from areas where id = old.area_id;
    perform area_subtree_bump(p, old.disc, old.sys, old.b, -old.n);
  end if;
  if tg_op in ('UPDATE', 'INSERT') then
    select path into p from areas where id = new.area_id;
    perform area_subtree_bump(p, new.disc, new.sys, new.b, new.n);
  end if;
  return null;
end $function$;

-- area_state(aid text) · may call: anon, authenticated, public, service_role
CREATE OR REPLACE FUNCTION public.area_state(aid text)
 RETURNS text
 LANGUAGE sql
 STABLE
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select r.name
  from public.areas a
  join public.areas s on s.path = subpath(a.path, 0, 2)
  join public.place_regions() r on r.name = s.name
  where a.id = aid and nlevel(a.path) >= 2
  limit 1
$function$;

-- area_subtree_bump(p ltree, d text, s text, bk integer, delta integer) · may call: service_role
CREATE OR REPLACE FUNCTION public.area_subtree_bump(p ltree, d text, s text, bk integer, delta integer)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  k integer;
  anc text;
begin
  if p is null or delta = 0 or nlevel(p) < 2 then return; end if;
  for k in 0 .. nlevel(p) - 2 loop
    anc := subpath(p, k, 1)::text;
    -- A label naming no area (a hand-damaged path) is skipped, never allowed to fail a route write.
    continue when not exists (select 1 from areas where id = anc);
    if delta > 0 then
      insert into area_subtree_rollup (area_id, disc, sys, b, n) values (anc, d, s, bk, delta)
      on conflict (area_id, disc, sys, b) do update set n = area_subtree_rollup.n + excluded.n;
    else
      update area_subtree_rollup set n = n + delta where area_id = anc and disc = d and sys = s and b = bk;
      delete from area_subtree_rollup where area_id = anc and disc = d and sys = s and b = bk and n <= 0;
    end if;
  end loop;
end $function$;

-- area_subtree_rebuild(p_root text, p_only_root boolean) · may call: service_role
CREATE OR REPLACE FUNCTION public.area_subtree_rebuild(p_root text, p_only_root boolean DEFAULT false)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  rp ltree;
  n integer;
begin
  select path into rp from areas where id = p_root;
  if rp is null then return 0; end if;
  lock table routes in share row exclusive mode;
  lock table areas in share row exclusive mode;
  if p_only_root then
    delete from area_subtree_rollup where area_id = p_root;
    insert into area_subtree_rollup (area_id, disc, sys, b, n)
    select p_root, x.disc, x.sys, x.b, sum(x.n)
      from area_route_rollup x
      join areas a on a.id = x.area_id
     where a.path <@ rp and nlevel(a.path) > nlevel(rp)
     group by 1, 2, 3, 4;
  else
    delete from area_subtree_rollup s using areas a where a.id = s.area_id and a.path <@ rp;
    insert into area_subtree_rollup (area_id, disc, sys, b, n)
    select subpath(a.path, k, 1)::text, x.disc, x.sys, x.b, sum(x.n)
      from area_route_rollup x
      join areas a on a.id = x.area_id
      cross join lateral generate_series(nlevel(rp) - 1, nlevel(a.path) - 2) k
     where a.path <@ rp
       and exists (select 1 from areas anc where anc.id = subpath(a.path, k, 1)::text)
     group by 1, 2, 3, 4;
  end if;
  get diagnostics n = row_count;
  return n;
end $function$;

-- area_takes_photos(p_area_id text) · may call: anon, authenticated, public, service_role
CREATE OR REPLACE FUNCTION public.area_takes_photos(p_area_id text)
 RETURNS boolean
 LANGUAGE sql
 STABLE
 SET search_path TO 'public'
AS $function$
  select case
    when a.id is null then false
    when a.area_type is null or a.area_type in ('state', 'range', 'country', 'world') then false
    when a.area_type = 'peak' then true
    when a.lat is null or a.lng is null or not exists (
      select 1 from areas d where d.path <@ a.path and d.id <> a.id and d.lat is not null and d.lng is not null)
      then not exists (select 1 from areas c join areas g on g.parent_id = c.id where c.parent_id = a.id)
    else not exists (
      select 1 from areas d
       where d.path <@ a.path and d.id <> a.id and d.lat is not null and d.lng is not null
         and 2 * 6371 * asin(sqrt(power(sin(radians(d.lat - a.lat) / 2), 2)
               + cos(radians(a.lat)) * cos(radians(d.lat)) * power(sin(radians(d.lng - a.lng) / 2), 2))) > 2)
  end
  from (select 1) one left join areas a on a.id = p_area_id
$function$;

-- area_top_contributors(aid text, lim integer) · may call: anon, authenticated, public, service_role
CREATE OR REPLACE FUNCTION public.area_top_contributors(aid text, lim integer DEFAULT 3)
 RETURNS TABLE(contributor text, n bigint)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select cp.contributor, sum(cp.pts)::bigint as n
  from contribution_points() cp
  join areas pa on pa.id = aid
  left join profiles p on p.id::text = cp.contributor
  where cp.area_path <@ pa.path
    and coalesce(p.show_on_ranks, true)
    and (p.id is null or private.is_active_user(p.id))
    and (p.id is null or auth.uid() is null or not exists (
          select 1 from blocked_users b
           where (b.blocker = p.id and b.blocked = auth.uid())
              or (b.blocker = auth.uid() and b.blocked = p.id)))
  group by cp.contributor
  order by n desc, cp.contributor
  limit lim;
$function$;

-- area_warnings_at(p_area_id text) · may call: anon, authenticated, service_role
CREATE OR REPLACE FUNCTION public.area_warnings_at(p_area_id text)
 RETURNS TABLE(id uuid, area_id text, area_name text, kind text, text text, starts date, ends date, created_at timestamp with time zone)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  with me as (
    select a.path from areas a where a.id = p_area_id
  ), scope as (
    select a.id, a.name from areas a, me where me.path is not null and a.path @> me.path
    union
    select a.id, a.name from areas a where a.id = p_area_id
  )
  select c.id, c.area_id, s.name, c.value ->> 'kind', c.value ->> 'text',
         _ymd_or_null(c.value ->> 'starts'), _ymd_or_null(c.value ->> 'ends'), c.created_at
    from contributions c
    join scope s on s.id = c.area_id
   where c.kind = 'area_warning'
     and c.route_id is null
     and c.status <> 'rejected'
     and _ymd_or_null(c.value ->> 'ends') >= current_date - 1
     and _ymd_or_null(c.value ->> 'starts') <= current_date + 1
   order by c.created_at desc
   limit 50;
$function$;

-- areas_cascade_path() · may call: service_role
CREATE OR REPLACE FUNCTION public.areas_cascade_path()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_temp'
AS $function$
begin
  if old.path is not distinct from new.path then return null; end if;
  update areas set path = new.path || subpath(path, nlevel(old.path))
   where parent_id = new.id and path is distinct from new.path || subpath(path, nlevel(old.path));
  if old.parent_id is distinct from new.parent_id and coalesce(new.route_count, 0) <> 0 then
    update areas set route_count = route_count - new.route_count where path @> old.path and id <> new.id;
    update areas set route_count = route_count + new.route_count where path @> new.path and id <> new.id;
  end if;
  return null;
end $function$;

-- areas_in_subtree(root_id text, q text, lim integer) · may call: anon, authenticated, public, service_role
CREATE OR REPLACE FUNCTION public.areas_in_subtree(root_id text, q text, lim integer DEFAULT 40)
 RETURNS TABLE(id text, name text, area_type text, route_count integer, parent_id text, parent_name text, total bigint)
 LANGUAGE sql
 STABLE
AS $function$
  with needle as (
    -- `bare` drops a leading honorific so "baker" scores against "Mount Baker" the same way
    -- "mount baker" does. Compared on CANONICAL forms, so "mt" and "mount" are one honorific.
    -- It can only be empty if the caller sent a bare honorific, and every comparison against
    -- it is guarded — an empty needle would make `like '' || '%'` true for every row.
    select search_canon(q) as raw,
           regexp_replace(search_canon(q), '^(mount|the) ', '') as bare,
           search_clean(q) as clean,
           search_patterns(q) as pats
  ),
  strict as (
    select a.id, a.name, a.area_type, a.route_count, a.parent_id, 0::real as sim
      from areas a
      join areas root on root.id = root_id, needle n
     where a.path <@ root.path
       and a.id <> root_id
       and coalesce(a.name_search, search_norm(a.name)) like all (n.pats)
  ),
  -- ONLY when nothing matched. Blending near-misses into a query that works would change its
  -- result set and its `total`, which is exactly what 0147 promised a working search would
  -- never do.
  fuzzy as (
    select a.id, a.name, a.area_type, a.route_count, a.parent_id,
           word_similarity(n.clean, coalesce(a.name_search, search_norm(a.name))) as sim
      from areas a
      join areas root on root.id = root_id, needle n
     where not exists (select 1 from strict)
       and n.clean <> ''
       and a.path <@ root.path
       and a.id <> root_id
       and word_similarity(n.clean, coalesce(a.name_search, search_norm(a.name))) >= 0.5
  ),
  canon as materialized (
    select h.*, search_canon(h.name) as lname
      from (select * from strict union all select * from fuzzy) h
  ),
  hit as (
    select c.*, regexp_replace(c.lname, '^(mount|the) ', '') as bname
      from canon c
  ),
  scored as (
    select h.*,
           case
             when h.sim > 0 then 5
             when h.lname = n.raw then 100
             when n.bare <> '' and (h.bname = n.raw or h.lname = n.bare or h.bname = n.bare) then 90
             when h.lname like n.raw || '%' then 80
             when n.bare <> '' and (h.bname like n.raw || '%' or h.lname like n.bare || '%') then 70
             -- A word-boundary hit ("north ridge" inside "direct north ridge") beats a mid-word
             -- one. Canonical forms hold only [a-z0-9 ], so LIKE needs no escaping here.
             when h.lname like '% ' || n.raw || '%' then 60
             else 10
           end as score,
           count(*) over () as total
      from hit h, needle n
  )
  select s.id, s.name, s.area_type, s.route_count, s.parent_id, pa.name as parent_name, s.total
    from scored s
    left join areas pa on pa.id = s.parent_id
   order by s.score desc, s.sim desc, s.route_count desc nulls last, s.name
   limit lim;
$function$;

-- areas_leaf_xor() · may call: anon, authenticated, public, service_role
CREATE OR REPLACE FUNCTION public.areas_leaf_xor()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
  begin
    if new.parent_id is not null
       and exists (select 1 from routes where area_id = new.parent_id) then
      raise exception 'cannot nest "%" under "%" — that area holds routes (leaf XOR parent)',
        new.id, new.parent_id;
    end if;
    return new;
  end $function$;

-- areas_path_moves_rollup() · may call: anon, authenticated, public, service_role
CREATE OR REPLACE FUNCTION public.areas_path_moves_rollup()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  x record;
begin
  if old.path is not distinct from new.path then return null; end if;
  for x in select disc, sys, b, n from area_route_rollup where area_id = new.id loop
    perform area_subtree_bump(old.path, x.disc, x.sys, x.b, -x.n);
    perform area_subtree_bump(new.path, x.disc, x.sys, x.b, x.n);
  end loop;
  return null;
end $function$;

-- areas_recompute_disciplines(target_area_id text) · may call: anon, authenticated, public, service_role
CREATE OR REPLACE FUNCTION public.areas_recompute_disciplines(target_area_id text)
 RETURNS void
 LANGUAGE plpgsql
AS $function$
begin
  update areas a set disciplines = coalesce((
    select array_agg(d order by d) from (
      select distinct
        case when a.area_type = 'peak' and r.discipline in ('trad','sport','toprope','aid','bouldering','rock')
             then 'alpine' else r.discipline end as d
      from areas c
      join routes r on r.area_id = c.id
      where c.path <@ a.path and r.discipline is not null
    ) s
    where d <> 'rock'
  ), '{}')
  where a.id = target_area_id and a.area_type in ('peak', 'crag');
end $function$;

-- areas_set_path() · may call: anon, authenticated, public, service_role
CREATE OR REPLACE FUNCTION public.areas_set_path()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
  begin
    if new.parent_id is null then
      new.path := text2ltree(new.id);
    else
      new.path := (select path from areas where id = new.parent_id) || text2ltree(new.id);
      if new.path is null then
        raise exception 'parent area "%" not found', new.parent_id;
      end if;
    end if;
    return new;
  end $function$;

-- areas_type_change_disciplines() · may call: anon, authenticated, public, service_role
CREATE OR REPLACE FUNCTION public.areas_type_change_disciplines()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
begin
  perform areas_recompute_disciplines(new.id);
  return null;
end $function$;

-- areas_update_dominant_discipline(target_area_id text) · may call: anon, authenticated, public, service_role
CREATE OR REPLACE FUNCTION public.areas_update_dominant_discipline(target_area_id text)
 RETURNS void
 LANGUAGE plpgsql
AS $function$
declare
  t text;
  cur text;
  mountain_types constant text[] := array['alpine','mountaineering','scrambling','ice','mixed','hiking'];
begin
  select area_type, dominant_discipline into t, cur from areas where id = target_area_id;
  if t = 'peak' then
    if cur = any(mountain_types) then
      return;  -- already a mountain type (voted or researched): keep it
    end if;
    update areas set dominant_discipline = coalesce(
      (select discipline from routes
        where area_id = target_area_id and discipline = any(mountain_types)
        group by discipline
        order by count(*) desc, discipline
        limit 1),
      case when exists (select 1 from routes where area_id = target_area_id) then 'alpine' end,
      cur)
    where id = target_area_id;
  else
    update areas set dominant_discipline = (
      select discipline from routes
      where area_id = target_area_id and discipline is not null
      group by discipline
      order by count(*) desc, discipline
      limit 1
    )
    where id = target_area_id;
  end if;
end $function$;

-- assign_crew_gear(p_crew_id uuid, p_user_id uuid, p_item text, p_on boolean) · may call: authenticated, service_role
CREATE OR REPLACE FUNCTION public.assign_crew_gear(p_crew_id uuid, p_user_id uuid, p_item text, p_on boolean)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare n integer;
begin
  if auth.uid() is not null and not public.is_active_user(auth.uid()) then
    raise exception 'This account cannot post right now.' using errcode = '42501';
  end if;
  if auth.uid() is null then raise exception 'sign in to coordinate gear'; end if;
  if p_item is null or length(trim(p_item)) = 0 or length(p_item) > 80 then
    raise exception 'a gear item must be 1-80 characters'; end if;
  -- The caller: a confirmed member, or a pending one changing only their own claims.
  if not exists (select 1 from crew_members where crew_id = p_crew_id and user_id = auth.uid()
                  and (status = 'confirmed' or (status = 'pending' and p_user_id = auth.uid()))) then
    raise exception 'you are not in this crew'; end if;

  if not p_on then
    update crew_members
       set gear_claims = array(select g from unnest(gear_claims) with ordinality u(g, i) where lower(g) <> lower(p_item) order by i)
     where crew_id = p_crew_id and user_id = p_user_id and status in ('confirmed','pending');
    get diagnostics n = row_count;
    if n = 0 then raise exception 'that climber is not in this crew'; end if;
    return;
  end if;

  -- The target: a confirmed member, or the caller themselves.
  if not exists (select 1 from crew_members where crew_id = p_crew_id and user_id = p_user_id) then
    raise exception 'that climber is not in this crew'; end if;
  if not exists (select 1 from crew_members where crew_id = p_crew_id and user_id = p_user_id
                  and (status = 'confirmed' or (status = 'pending' and p_user_id = auth.uid()))) then
    raise exception 'that climber has not been confirmed in this crew'; end if;
  -- Already theirs, in any spelling: nothing to write, so nothing to refuse (as 0289).
  if exists (select 1 from crew_members m, unnest(m.gear_claims) g
              where m.crew_id = p_crew_id and m.user_id = p_user_id and lower(g) = lower(p_item)) then
    return; end if;
  -- The item: on the crew's list, in any capitals.
  if not exists (select 1 from crew_members m, unnest(m.gear_extras) g
                  where m.crew_id = p_crew_id and lower(g) = lower(p_item)) then
    raise exception 'that item is not on this crew''s gear list'; end if;

  -- One statement, so two taps at once cannot both append: the second re-reads the row the first wrote.
  update crew_members set gear_claims = array_append(gear_claims, p_item)
   where crew_id = p_crew_id and user_id = p_user_id
     and not exists (select 1 from unnest(gear_claims) g where lower(g) = lower(p_item))
     and coalesce(array_length(gear_claims,1),0) < 100;
  get diagnostics n = row_count;
  if n = 0 and not exists (select 1 from crew_members m, unnest(m.gear_claims) g
                            where m.crew_id = p_crew_id and m.user_id = p_user_id and lower(g) = lower(p_item)) then
    raise exception 'too many gear items'; end if;
end;
$function$;

-- ban_group_member(gid uuid, who uuid, reason text) · may call: authenticated, service_role
CREATE OR REPLACE FUNCTION public.ban_group_member(gid uuid, who uuid, reason text DEFAULT NULL::text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare r text; why text := nullif(btrim(coalesce(reason, '')), '');
begin
  if auth.uid() is not null and not public.is_active_user(auth.uid()) then
    raise exception 'This account cannot post right now.' using errcode = '42501';
  end if;
  if not is_group_manager(gid) then
    raise exception 'Only the group’s organizer or a moderator can ban someone' using errcode = '42501';
  end if;
  if who is null or who = auth.uid() then
    raise exception 'You can’t ban yourself' using errcode = '22023';
  end if;
  select role into r from group_members where group_id = gid and user_id = who;
  if r = 'owner' then
    raise exception 'The group’s owner can’t be banned' using errcode = '42501';
  end if;
  if r = 'moderator' and not is_group_owner(gid) then
    raise exception 'Only the owner can ban a moderator' using errcode = '42501';
  end if;
  if why is not null and length(why) > 300 then
    raise exception 'Keep the reason to 300 characters' using errcode = '22001';
  end if;
  delete from group_members where group_id = gid and user_id = who;
  insert into group_bans (group_id, user_id, banned_by, reason) values (gid, who, auth.uid(), why)
    on conflict (group_id, user_id) do update set banned_by = excluded.banned_by, reason = excluded.reason, created_at = now();
end $function$;

-- base_checkin_dist_m(lat1 double precision, lng1 double precision, lat2 double precision, lng2 double precision) · may call: anon, authenticated, public, service_role
CREATE OR REPLACE FUNCTION public.base_checkin_dist_m(lat1 double precision, lng1 double precision, lat2 double precision, lng2 double precision)
 RETURNS double precision
 LANGUAGE sql
 IMMUTABLE
AS $function$
  select 6371000 * 2 * asin(sqrt(
    power(sin(radians(lat2 - lat1) / 2), 2)
    + cos(radians(lat1)) * cos(radians(lat2)) * power(sin(radians(lng2 - lng1) / 2), 2)))
$function$;

-- broadcast_moderation_takedown() · may call: service_role
CREATE OR REPLACE FUNCTION public.broadcast_moderation_takedown()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_temp'
AS $function$
begin
  if old.moderation = 'visible' and new.moderation <> 'visible' then
    begin
      perform realtime.send(jsonb_build_object('table', tg_table_name, 'id', new.id), 'taken_down', 'moderation', false);
    exception when others then
      raise warning 'moderation broadcast failed for %.%: %', tg_table_name, new.id, sqlerrm;
    end;
  end if;
  return null;
end;
$function$;

-- can_contribute_fields(uid uuid) · may call: authenticated, service_role
CREATE OR REPLACE FUNCTION public.can_contribute_fields(uid uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select case when uid is not distinct from auth.uid() or (auth.role() = 'service_role' or is_admin(auth.uid()))
              then private.can_contribute_fields(uid) end;
$function$;

-- can_flag(uid uuid) · may call: authenticated, service_role
CREATE OR REPLACE FUNCTION public.can_flag(uid uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select case when uid is not distinct from auth.uid() or (auth.role() = 'service_role' or is_admin(auth.uid()))
              then private.can_flag(uid) end;
$function$;

-- can_invite_to_group_event(eid uuid, who uuid) · may call: authenticated, service_role
CREATE OR REPLACE FUNCTION public.can_invite_to_group_event(eid uuid, who uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select exists (
    select 1 from group_events e join groups g on g.id = e.group_id
    where e.id = eid
      and is_group_member(e.group_id)
      and not exists (select 1 from blocked_users b where b.blocker = who and b.blocked = auth.uid())
      and (g.visibility is distinct from 'private'
           or exists (select 1 from group_members m where m.group_id = e.group_id and m.user_id = who and m.status = 'active'))
  );
$function$;

-- can_read_group_event(eid uuid) · may call: authenticated, service_role
CREATE OR REPLACE FUNCTION public.can_read_group_event(eid uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select exists (select 1 from group_events e where e.id = eid and is_group_member(e.group_id))
      or exists (select 1 from group_event_invites i where i.event_id = eid and i.invitee = auth.uid());
$function$;

-- can_review(uid uuid) · may call: anon, authenticated, service_role
CREATE OR REPLACE FUNCTION public.can_review(uid uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select uid is not null and (
    coalesce(is_admin(uid), false)
    or (coalesce((select p.is_reviewer from profiles p where p.id = uid), false) and coalesce(is_active_user(uid), false))
  );
$function$;

-- cancel_crew_invites_on_block() · may call: service_role
CREATE OR REPLACE FUNCTION public.cancel_crew_invites_on_block()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  r record;
begin
  for r in
    select m.crew_id, m.user_id
      from crew_members m join crews c on c.id = m.crew_id
     where m.status in ('invited', 'pending')
       and ((c.created_by = new.blocker and m.user_id = new.blocked)
         or (c.created_by = new.blocked and m.user_id = new.blocker))
  loop
    begin
      -- The status is asked again: one accepted a moment ago is a membership, and stays.
      delete from crew_members where crew_id = r.crew_id and user_id = r.user_id and status in ('invited', 'pending');
    exception when others then
      raise warning 'cancel_crew_invites_on_block, crew %: %', r.crew_id, sqlerrm;
    end;
  end loop;
  return null;
end;
$function$;

-- catalog_breadcrumb(p ltree) · may call: anon, authenticated, public, service_role
CREATE OR REPLACE FUNCTION public.catalog_breadcrumb(p ltree)
 RETURNS text
 LANGUAGE sql
 STABLE PARALLEL SAFE
AS $function$
  select string_agg(a.name, ' › ' order by l.i)
    from unnest(string_to_array(p::text, '.')) with ordinality as l(id, i)
    join areas a on a.id = l.id
   where l.i >= 2
$function$;

-- catalog_find_area(p_name text, p_state text, p_lat double precision, p_lng double precision, p_km double precision) · may call: anon, authenticated, public, service_role
CREATE OR REPLACE FUNCTION public.catalog_find_area(p_name text, p_state text DEFAULT NULL::text, p_lat double precision DEFAULT NULL::double precision, p_lng double precision DEFAULT NULL::double precision, p_km double precision DEFAULT 5)
 RETURNS TABLE(area_id text, breadcrumb text, area_type text, holds text, route_count integer, km numeric, match text)
 LANGUAGE sql
 STABLE
AS $function$
  with st as materialized (select a.path from areas a
          where p_state is not null and nlevel(a.path) = 2
            and (a.id = p_state or public.search_canon(a.name) = public.search_canon(p_state))),
  hits as (
    select a.id, a.path, a.name, a.area_type, a.lat, a.lng, a.route_count, 'same name' as m
      from areas a
     where public.catalog_key(a.name) = (select public.catalog_key(p_name))
       and (p_state is null or a.path <@ (select path from st))
    union all
    select a.id, a.path, a.name, a.area_type, a.lat, a.lng, a.route_count, 'name overlaps' as m
      from areas a
     where p_lat is not null and p_lng is not null
       and length((select public.catalog_key(p_name))) >= 4
       and a.lat between p_lat - p_km / 111.0 and p_lat + p_km / 111.0
       and a.lng between p_lng - p_km / (111.0 * cos(radians(p_lat))) and p_lng + p_km / (111.0 * cos(radians(p_lat)))
       and (p_state is null or a.path <@ (select path from st))
       and public.catalog_key(a.name) <> (select public.catalog_key(p_name))
       and length(public.catalog_key(a.name)) >= 4
       and (public.catalog_key(a.name) like '%' || (select public.catalog_key(p_name)) || '%'
            or (select public.catalog_key(p_name)) like '%' || public.catalog_key(a.name) || '%')
       and catalog_km(p_lat, p_lng, a.lat, a.lng) <= p_km
  )
  select h.id, catalog_breadcrumb(h.path), h.area_type,
         case when exists (select 1 from areas c where c.parent_id = h.id) then 'sub-areas' else 'routes' end,
         h.route_count,
         round(catalog_km(p_lat, p_lng, h.lat, h.lng)::numeric, 2),
         h.m
    from hits h
   order by catalog_km(p_lat, p_lng, h.lat, h.lng) nulls last, h.route_count desc
   limit 25
$function$;

-- catalog_find_route(p_name text, p_area_id text, p_km double precision) · may call: anon, authenticated, public, service_role
CREATE OR REPLACE FUNCTION public.catalog_find_route(p_name text, p_area_id text, p_km double precision DEFAULT 3)
 RETURNS TABLE(route_id text, name text, grade text, breadcrumb text, km numeric, match text)
 LANGUAGE sql
 STABLE
AS $function$
  with t as (select a.id, a.name, a.lat, a.lng, subpath(a.path, 0, 2) st from areas a where a.id = p_area_id),
  q as (select public.catalog_key(p_name) k),
  near as (
    select a.id, catalog_km(t.lat, t.lng, a.lat, a.lng) km
      from areas a, t
     where a.path <@ t.st
       and (a.id = t.id
            or catalog_km(t.lat, t.lng, a.lat, a.lng) <= p_km
            or public.catalog_key(a.name) = public.catalog_key(t.name)))
  select r.id, r.name, r.grade, catalog_breadcrumb(a.path) || ' › ' || r.name,
         round(n.km::numeric, 2),
         case when public.catalog_key(r.name) = q.k then 'same name' else 'name overlaps' end
    from near n
    join routes r on r.area_id = n.id
    join areas a on a.id = r.area_id, q
   where public.catalog_key(r.name) = q.k
      or (length(q.k) >= 5 and length(public.catalog_key(r.name)) >= 5
          and (public.catalog_key(r.name) like '%' || q.k || '%' or q.k like '%' || public.catalog_key(r.name) || '%'))
   order by (public.catalog_key(r.name) = q.k) desc, n.km nulls last
   limit 25
$function$;

-- catalog_key(t text) · may call: anon, authenticated, public, service_role
CREATE OR REPLACE FUNCTION public.catalog_key(t text)
 RETURNS text
 LANGUAGE sql
 IMMUTABLE PARALLEL SAFE
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select coalesce(nullif(string_agg(u.w, ' ' order by u.i), ''), public.search_canon(t))
    from unnest(string_to_array(public.search_canon(t), ' ')) with ordinality as u(w, i)
   where u.w not in ('the', 'mount', 'mountain', 'mountains', 'peak', 'peaks', 'area', 'areas',
                     'climbing', 'climbs', 'crag', 'crags', 'ice', 'route', 'via', 'and', 'of')
$function$;

-- catalog_km(lat1 double precision, lng1 double precision, lat2 double precision, lng2 double precision) · may call: anon, authenticated, public, service_role
CREATE OR REPLACE FUNCTION public.catalog_km(lat1 double precision, lng1 double precision, lat2 double precision, lng2 double precision)
 RETURNS double precision
 LANGUAGE sql
 IMMUTABLE PARALLEL SAFE
AS $function$
  select case when lat1 is null or lat2 is null then null else
    6371 * 2 * asin(sqrt(power(sin(radians(lat2 - lat1) / 2), 2)
      + cos(radians(lat1)) * cos(radians(lat2)) * power(sin(radians(lng2 - lng1) / 2), 2))) end
$function$;

-- catalog_sibling_key(t text) · may call: anon, authenticated, public, service_role
CREATE OR REPLACE FUNCTION public.catalog_sibling_key(t text)
 RETURNS text
 LANGUAGE sql
 IMMUTABLE PARALLEL SAFE
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select coalesce(nullif(string_agg(u.w, ' ' order by u.i), ''), public.search_canon(t))
    from unnest(string_to_array(public.search_canon(t), ' ')) with ordinality as u(w, i)
   where u.w not in ('the', 'area', 'areas', 'climbing', 'climbs', 'ice')
$function$;

-- check_in_at_route_base(p_route_id text, p_lat double precision, p_lng double precision, p_accuracy_m double precision, p_samples integer, p_fixed_at timestamp with time zone) · may call: authenticated, service_role
CREATE OR REPLACE FUNCTION public.check_in_at_route_base(p_route_id text, p_lat double precision, p_lng double precision, p_accuracy_m double precision, p_samples integer, p_fixed_at timestamp with time zone)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  me        uuid := auth.uid();
  r         record;
  wp        jsonb;
  wtype     text;
  wname     text;
  wlat      double precision;
  wlng      double precision;
  d         double precision;
  best      double precision := null;   -- distance to the nearest anchor that ACCEPTS the fix
  best_kind text := null;
  near      double precision := null;   -- distance to the nearest anchor of any kind
  near_rad  double precision := null;
  near_kind text := null;
  anchors   integer := 0;
  area_rad  double precision;
  th_d      double precision;
  area_th   double precision;
  prev      record;
  secs      double precision;
  n_day     integer;
begin
  if auth.uid() is not null and not public.is_active_user(auth.uid()) then
    raise exception 'This account cannot post right now.' using errcode = '42501';
  end if;
  if me is null then
    raise exception 'sign in to check in' using errcode = '42501';
  end if;
  if p_lat is null or p_lng is null or p_lat not between -90 and 90 or p_lng not between -180 and 180 then
    return jsonb_build_object('ok', false, 'reason', 'bad_fix');
  end if;
  -- Matches the client's own bar. A fix this vague cannot place a climber at a cliff base.
  if p_accuracy_m is null or p_accuracy_m <= 0 or p_accuracy_m > 50 then
    return jsonb_build_object('ok', false, 'reason', 'accuracy', 'accuracy_m', p_accuracy_m, 'limit_m', 50);
  end if;
  -- A fix taken with no signal may be sent later, from the car. Seven days bounds how stale a
  -- queued check-in may be; a fix from the future is a clock or a forgery.
  if p_fixed_at is null or p_fixed_at > now() + interval '5 minutes' or p_fixed_at < now() - interval '7 days' then
    return jsonb_build_object('ok', false, 'reason', 'stale');
  end if;

  select rt.id, rt.waypoints, a.lat as alat, a.lng as alng, a.area_type, a.coords_approx
    into r
    from routes rt left join areas a on a.id = rt.area_id
   where rt.id = p_route_id;
  if not found then
    raise exception 'no such route' using errcode = 'P0002';
  end if;

  -- Anchor 1: the area's own coordinate.
  if r.alat is not null and r.alng is not null then
    area_rad := case when r.area_type = 'peak' then 5000 else 500 end
              * case when coalesce(r.coords_approx, false) then 4 else 1 end;
    d := base_checkin_dist_m(p_lat, p_lng, r.alat, r.alng);
    anchors := anchors + 1;
    if d <= area_rad and (best is null or d < best) then best := d; best_kind := coalesce(r.area_type, 'crag'); end if;
    if near is null or d - area_rad < near - near_rad then near := d; near_rad := area_rad; near_kind := coalesce(r.area_type, 'crag'); end if;
  end if;

  -- Anchor 2: any waypoint the route itself records as its base or start.
  if jsonb_typeof(r.waypoints) = 'array' then
    for wp in select * from jsonb_array_elements(r.waypoints) loop
      wtype := lower(coalesce(wp->>'type', ''));
      wname := lower(coalesce(wp->>'name', ''));
      if (wp->>'lat') !~ '^-?[0-9]+(\.[0-9]+)?$' or (wp->>'lng') !~ '^-?[0-9]+(\.[0-9]+)?$' then continue; end if;
      wlat := (wp->>'lat')::double precision;
      wlng := (wp->>'lng')::double precision;
      if route_base_wp_type(wtype)
         or wname ~ '(^|[^a-z])(base of|start of|route start|bergschrund)' then
        d := base_checkin_dist_m(p_lat, p_lng, wlat, wlng);
        anchors := anchors + 1;
        if d <= 600 and (best is null or d < best) then best := d; best_kind := 'base pin'; end if;
        if near is null or d - 600 < near - near_rad then near := d; near_rad := 600; near_kind := 'base pin'; end if;
      end if;
    end loop;
  end if;

  if anchors = 0 then
    return jsonb_build_object('ok', false, 'reason', 'no_location');
  end if;
  if best is null then
    return jsonb_build_object('ok', false, 'reason', 'too_far', 'distance_m', round(near), 'radius_m', near_rad, 'anchor', near_kind);
  end if;

  -- Standing at the trailhead is not standing at the base — unless the climb IS roadside, i.e. its
  -- own coordinate is within 600 m of that trailhead.
  if jsonb_typeof(r.waypoints) = 'array' then
    for wp in select * from jsonb_array_elements(r.waypoints) loop
      wtype := lower(coalesce(wp->>'type', ''));
      if wtype not in ('trailhead', 'trailhead/pass') then continue; end if;
      if (wp->>'lat') !~ '^-?[0-9]+(\.[0-9]+)?$' or (wp->>'lng') !~ '^-?[0-9]+(\.[0-9]+)?$' then continue; end if;
      wlat := (wp->>'lat')::double precision;
      wlng := (wp->>'lng')::double precision;
      th_d := base_checkin_dist_m(p_lat, p_lng, wlat, wlng);
      area_th := case when r.alat is null then null else base_checkin_dist_m(r.alat, r.alng, wlat, wlng) end;
      if th_d <= 300 and (area_th is null or area_th > 600) then
        return jsonb_build_object('ok', false, 'reason', 'trailhead', 'distance_m', round(th_d));
      end if;
    end loop;
  end if;

  -- Impossible travel: your previous check-in on another route, and a speed no car keeps up.
  select lat, lng, fixed_at into prev
    from route_base_checkins
   where user_id = me and route_id <> p_route_id
   order by fixed_at desc limit 1;
  if found then
    secs := greatest(abs(extract(epoch from (p_fixed_at - prev.fixed_at))), 60);
    if base_checkin_dist_m(p_lat, p_lng, prev.lat, prev.lng) / secs > 70 then
      return jsonb_build_object('ok', false, 'reason', 'travel');
    end if;
  end if;

  select count(*) into n_day from route_base_checkins where user_id = me and updated_at > now() - interval '1 day';
  if n_day >= 40 then
    return jsonb_build_object('ok', false, 'reason', 'rate');
  end if;

  insert into route_base_checkins (route_id, user_id, lat, lng, accuracy_m, samples, fixed_at)
  values (p_route_id, me, p_lat, p_lng, p_accuracy_m, greatest(coalesce(p_samples, 1), 1), p_fixed_at)
  on conflict (route_id, user_id) do update
     set lat = excluded.lat, lng = excluded.lng, accuracy_m = excluded.accuracy_m,
         samples = excluded.samples, fixed_at = excluded.fixed_at, updated_at = now();

  return jsonb_build_object('ok', true, 'distance_m', round(best), 'anchor', best_kind);
end;
$function$;

-- claim_crew_email_invites() · may call: anon, authenticated, public, service_role
CREATE OR REPLACE FUNCTION public.claim_crew_email_invites()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
begin
  if new.email_confirmed_at is null then return new; end if;

  -- As claim_my_crew_email_invites() (0697). An invite this account does not take is left unclaimed, never raised:
  -- this runs inside creating the account.
  insert into public.crew_members (crew_id, user_id, status, note, invited_by)
  select i.crew_id, new.id, 'invited', coalesce(i.note, ''), c.created_by
    from public.crew_email_invites i
    join public.crews c on c.id = i.crew_id
   where lower(i.email) = lower(new.email)
     and i.claimed_by is null
     and c.created_by is not null
     and private.crew_invite_allowed(c.created_by, new.id)
     and not exists (select 1 from public.blocked_users b where b.blocker = c.created_by and b.blocked = new.id)
  on conflict (crew_id, user_id) do nothing;

  update public.crew_email_invites i
     set claimed_by = new.id, claimed_at = now()
    from public.crews c
   where c.id = i.crew_id
     and lower(i.email) = lower(new.email)
     and i.claimed_by is null
     and c.created_by is not null
     and private.crew_invite_allowed(c.created_by, new.id)
     and not exists (select 1 from public.blocked_users b where b.blocker = c.created_by and b.blocked = new.id);

  return new;
end;
$function$;

-- claim_my_crew_email_invites() · may call: anon, authenticated, service_role
CREATE OR REPLACE FUNCTION public.claim_my_crew_email_invites()
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  v_uid   uuid := auth.uid();
  v_email text;
  v_n     integer := 0;
begin
  if v_uid is null or not public.is_active_user(v_uid) then
    return 0;
  end if;

  -- Authoritative: the account's own email, not the JWT claim (which can be
  -- absent depending on how the session was minted).
  select lower(email) into v_email from auth.users where id = v_uid and email_confirmed_at is not null;
  if v_email is null or v_email = '' then
    return 0;
  end if;

  -- The inviter is the crew's organizer (0697): the row can then be accepted, and the invite test is asked of them.
  insert into public.crew_members (crew_id, user_id, status, note, invited_by)
  select i.crew_id, v_uid, 'invited', coalesce(i.note, ''), c.created_by
    from public.crew_email_invites i
    join public.crews c on c.id = i.crew_id
   where lower(i.email) = v_email
     and i.claimed_by is null
     and c.created_by is not null
     and private.crew_invite_allowed(c.created_by, v_uid)
     and not exists (select 1 from public.blocked_users b where b.blocker = c.created_by and b.blocked = v_uid)
  on conflict (crew_id, user_id) do nothing;

  update public.crew_email_invites i
     set claimed_by = v_uid, claimed_at = now()
    from public.crews c
   where c.id = i.crew_id
     and lower(i.email) = v_email
     and i.claimed_by is null
     and c.created_by is not null
     and private.crew_invite_allowed(c.created_by, v_uid)
     and not exists (select 1 from public.blocked_users b where b.blocker = c.created_by and b.blocked = v_uid);

  get diagnostics v_n = row_count;
  return v_n;
end;
$function$;

-- class_grade_num(t text) · may call: anon, authenticated, public, service_role
CREATE OR REPLACE FUNCTION public.class_grade_num(t text)
 RETURNS numeric
 LANGUAGE sql
 IMMUTABLE PARALLEL SAFE
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select coalesce(
    greatest(
      (select max(greatest(m[1]::int, coalesce(m[2]::int, 0))) from regexp_matches(t, 'class\s*(\d)(?:\s*[-–—]\s*(\d))?', 'gi') as m),
      (select max(m[1]::int) from regexp_matches(t, '(\d)\s*(?:rd|th|nd)?\s*class', 'gi') as m)),
    (select max(m[1]::int) from regexp_matches(t, '\m(\d)(?:st|nd|rd|th)\M', 'gi') as m))::numeric
$function$;

-- climb_logs_clear_stale_confirmations() · may call: service_role
CREATE OR REPLACE FUNCTION public.climb_logs_clear_stale_confirmations()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
begin
  if new.route_id is distinct from old.route_id
     or new.date_climbed is distinct from old.date_climbed
     or new.tick_type is distinct from old.tick_type then
    delete from climb_log_confirmations where log_id = new.id;
  elsif new.partners is distinct from old.partners then
    delete from climb_log_confirmations
     where log_id = new.id and not (partner_id = any(coalesce(new.partners, '{}')));
  end if;
  return new;
end $function$;

-- climb_logs_default_visibility() · may call: anon, authenticated, public, service_role
CREATE OR REPLACE FUNCTION public.climb_logs_default_visibility()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
begin
  if new.trip_report_visibility is null then
    select p.trip_reports_default into new.trip_report_visibility
      from profiles p where p.id = new.user_id;
    new.trip_report_visibility := coalesce(new.trip_report_visibility, 'public');
  end if;
  return new;
end;
$function$;

-- climb_logs_not_in_future() · may call: anon, authenticated, public, service_role
CREATE OR REPLACE FUNCTION public.climb_logs_not_in_future()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_temp'
AS $function$
begin
  if new.date_climbed is not null and new.date_climbed > (now() at time zone 'utc')::date + 1 then
    raise exception 'a climb cannot be logged for a date that has not happened yet (%)', new.date_climbed
      using errcode = '22008';
  end if;
  return new;
end $function$;

-- climb_logs_refresh_stars() · may call: anon, authenticated, public, service_role
CREATE OR REPLACE FUNCTION public.climb_logs_refresh_stars()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
begin
  if tg_op in ('UPDATE', 'DELETE') and old.stars is not null then perform refresh_route_stars(old.route_id); end if;
  if tg_op = 'INSERT' and new.stars is not null then perform refresh_route_stars(new.route_id); end if;
  if tg_op = 'UPDATE' and new.stars is not null and (old.stars is null or new.route_id is distinct from old.route_id) then
    perform refresh_route_stars(new.route_id);
  end if;
  return null;
end;
$function$;

-- comment_likes_count() · may call: service_role
CREATE OR REPLACE FUNCTION public.comment_likes_count()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
begin
  perform set_config('app.comment_likes_counting', 'on', true);
  if tg_op = 'INSERT' then
    update comments set likes = coalesce(likes, 0) + 1 where id = new.comment_id;
  else
    update comments set likes = greatest(coalesce(likes, 0) - 1, 0) where id = old.comment_id;
  end if;
  perform set_config('app.comment_likes_counting', '', true);
  return null;
end;
$function$;

-- comment_target_readable(t text) · may call: anon, authenticated, public, service_role
CREATE OR REPLACE FUNCTION public.comment_target_readable(t text)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select case
    when t is null then true
    when t like 'gp\_%' then exists (
      select 1 from group_posts p
      where p.id::text = substr(t, 4) and is_group_member(p.group_id))
    when t like 'ge\_%' then exists (
      select 1 from group_events e
      where e.id::text = substr(t, 4) and can_read_group_event(e.id))
    when t like 'tr\_%' then exists (
      select 1 from climb_logs l
      where l.id::text = substr(t, 4)
        and (l.user_id = auth.uid()
             or ((l.moderation = 'visible' or is_admin(auth.uid()))
                 and (l.trip_report_visibility = 'public'
                      or (l.trip_report_visibility = 'crew' and l.crew_id in (
                            select cm.crew_id from crew_members cm
                            where cm.user_id = auth.uid() and cm.status = 'confirmed'))
                      or (l.trip_report_visibility = 'friends' and is_my_friend(l.user_id))))))
    else true
  end;
$function$;

-- comments_guard_likes() · may call: anon, authenticated, public, service_role
CREATE OR REPLACE FUNCTION public.comments_guard_likes()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_temp'
AS $function$
begin
  if coalesce(current_setting('app.comment_likes_counting', true), '') = 'on' then
    return new;
  end if;
  if tg_op = 'INSERT' then
    new.likes := 0;
  else
    new.likes := old.likes;
  end if;
  return new;
end;
$function$;

-- comments_touch_updated_at() · may call: anon, authenticated, public, service_role
CREATE OR REPLACE FUNCTION public.comments_touch_updated_at()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
begin
  new.updated_at = now();
  return new;
end; $function$;

-- commitment_num(t text) · may call: anon, authenticated, public, service_role
CREATE OR REPLACE FUNCTION public.commitment_num(t text)
 RETURNS numeric
 LANGUAGE sql
 IMMUTABLE PARALLEL SAFE
AS $function$
  select greatest(
    case upper((regexp_match(t, '^\s*(?:grade\s+)?(VII|VI|IV|V|III|II|I)\M\+?(?:\s*[-/–]\s*(VII|VI|IV|V|III|II|I)\M)?', 'i'))[1])
      when 'I' then 1 when 'II' then 2 when 'III' then 3 when 'IV' then 4 when 'V' then 5 when 'VI' then 6 when 'VII' then 7 end,
    case upper((regexp_match(t, '^\s*(?:grade\s+)?(VII|VI|IV|V|III|II|I)\M\+?(?:\s*[-/–]\s*(VII|VI|IV|V|III|II|I)\M)?', 'i'))[2])
      when 'I' then 1 when 'II' then 2 when 'III' then 3 when 'IV' then 4 when 'V' then 5 when 'VI' then 6 when 'VII' then 7 end)::numeric
$function$;

-- contribution_consensus() · may call: service_role
CREATE OR REPLACE FUNCTION public.contribution_consensus()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
begin
  if new.kind <> 'field' or new.field is null or new.route_id is null or new.area_id is not null then
    return new;
  end if;
  if _edit_removes(route_field_page_value(new.route_id, new.field), new.value) then
    new.review_note := 'Removes something from the page — waits for ClimbMatch to check it';
  end if;
  return new;
end;
$function$;

-- contribution_points() · may call: service_role
CREATE OR REPLACE FUNCTION public.contribution_points()
 RETURNS TABLE(contributor text, k text, pts integer, area_path ltree)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select distinct on (x.contributor, x.k) x.contributor, x.k, x.pts, a.path
  from (
    select c.contributor, coalesce(c.area_id, r.area_id) as aid,
           case
             when c.kind = 'field' then 'f|' || coalesce(c.route_id, 'a:' || c.area_id, '') || '|' || coalesce(c.field, '')
             when c.kind = 'new_route' then 'n|' || c.id::text
             when c.kind = 'new_area' then 'na|' || c.id::text
             when c.kind = 'photo' then 'p|' || coalesce(c.route_id, 'a:' || c.area_id, '')
             when c.kind = 'pair' then 'pair|' || coalesce(c.route_id, '') || '|' || coalesce(c.value ->> 'with', c.id::text)
             else c.kind || '|' || coalesce(c.route_id, 'a:' || c.area_id, '')
           end as k,
           case c.kind when 'new_route' then 10 when 'photo' then 5 when 'field' then 2 when 'new_area' then 2 else 1 end as pts
      from contributions c
      left join routes r on r.id = c.route_id
     where c.contributor is not null and c.contributor not in ('anon', '')
       and case when c.kind in ('field', 'new_route', 'new_area', 'wall_order', 'area_warning') then c.status = 'approved'
                else c.status is distinct from 'rejected' end
    union all
    select t.created_by::text, t.area_id, 't|' || t.area_id, 5
      from topos t
     where t.created_by is not null and t.moderation = 'visible'
    union all
    select l.created_by::text, coalesce(r.area_id, t.area_id), 'l|' || coalesce(l.route_id, l.id::text), 2
      from topo_lines l
      join topos t on t.id = l.topo_id and t.moderation = 'visible'
      left join routes r on r.id = l.route_id
     where l.created_by is not null
    union all
    -- a trip report: once per route per month
    select cl.user_id::text, r.area_id,
           'rep|' || cl.route_id || '|' || to_char(coalesce(cl.date_climbed, cl.created_at::date), 'YYYY-MM'), 2
      from climb_logs cl
      join routes r on r.id = cl.route_id
     where cl.trip_report_visibility = 'public' and cl.moderation = 'visible'
       and (cl.tick_type = 'Conditions'
            or btrim(coalesce(cl.notes, '')) <> ''
            or cardinality(coalesce(cl.cond_tags, '{}')) > 0
            or btrim(coalesce(cl.beta, '')) <> '')
    union all
    -- a base check-in, once it is part of the confirmed spot the route's Base pin sits on (0672)
    select bc.user_id::text, r.area_id, 'base|' || bc.route_id, 2
      from (select route_id from route_base_checkins group by route_id having count(*) >= 3) g
      join routes r on r.id = g.route_id
      cross join lateral (select s.lat, s.lng from route_base_spots(g.route_id) s where s.confirmed limit 1) t
      join route_base_checkins bc on bc.route_id = g.route_id and base_checkin_dist_m(bc.lat, bc.lng, t.lat, t.lng) <= 25
     where exists (
       select 1 from jsonb_array_elements(case when jsonb_typeof(r.waypoints) = 'array' then r.waypoints else '[]'::jsonb end) w
        where route_base_wp_type(w->>'type')
          and case when (w->>'lat') ~ '^-?[0-9]+(\.[0-9]+)?$' and (w->>'lng') ~ '^-?[0-9]+(\.[0-9]+)?$'
                   then base_checkin_dist_m((w->>'lat')::double precision, (w->>'lng')::double precision, t.lat, t.lng) <= 25
                   else false end)
  ) x
  join areas a on a.id = x.aid
  order by x.contributor, x.k, x.pts desc;
$function$;

-- contribution_replaces_own_waiting() · may call: service_role
CREATE OR REPLACE FUNCTION public.contribution_replaces_own_waiting()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
begin
  delete from public.contributions c
   where c.id <> new.id
     and c.kind = 'field' and c.status = 'pending'
     and c.contributor = new.contributor
     and c.field = new.field
     and c.route_id is not distinct from new.route_id
     and c.area_id  is not distinct from new.area_id
     and (c.created_at < new.created_at or (c.created_at = new.created_at and c.id < new.id));
  return null;
end;
$function$;

-- contribution_result() · may call: service_role
CREATE OR REPLACE FUNCTION public.contribution_result()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  who uuid;
  nm  text := btrim(coalesce(new.value ->> 'name', ''));
  rid text;
  aname text;
begin
  if tg_op = 'INSERT' then
    new.result_id := null;
    return new;
  end if;
  new.result_id := old.result_id;
  if new.kind not in ('new_route', 'new_area') or old.status <> 'pending' or new.status = old.status then
    return new;
  end if;

  if new.status = 'approved' then
    if new.kind = 'new_route' then
      select r.id into rid from routes r
       where r.area_id = new.area_id and lower(btrim(r.name)) = lower(nm)
       limit 1;
    else
      select a.id into rid from areas a
       where a.parent_id = new.area_id and lower(btrim(a.name)) = lower(nm)
       limit 1;
    end if;
    new.result_id := rid;
  end if;

  -- contributor is text (0165 defaults it to auth.uid()); an old anonymous row has no one to tell.
  if new.contributor ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
    who := new.contributor::uuid;
  end if;
  if who is null or not exists (select 1 from profiles where id = who) then
    return new;
  end if;
  select name into aname from areas where id = new.area_id;

  if new.status = 'approved' and new.kind = 'new_route' then
    perform _notify(who, 'contribution_approved', 'Your climb is live: ' || coalesce(nullif(nm, ''), 'the climb you added'),
      'Added' || coalesce(' in ' || aname, '') || '. Climbed it? Log it from its page.',
      case when rid is null then null else jsonb_build_object('route', rid) end);
  elsif new.status = 'approved' then
    perform _notify(who, 'contribution_approved', 'Your area is live: ' || coalesce(nullif(nm, ''), 'the area you added'),
      'Added' || coalesce(' under ' || aname, '') || '. You can add its climbs now.',
      case when rid is null then null else jsonb_build_object('area', rid) end);
  elsif new.status = 'rejected' then
    perform _notify(who, 'contribution_rejected',
      case when new.kind = 'new_route' then 'The climb you added wasn''t approved: ' else 'The area you added wasn''t approved: ' end
        || coalesce(nullif(nm, ''), 'unnamed'),
      case when nullif(btrim(coalesce(new.review_note, '')), '') is null then null else 'Reason: ' || btrim(new.review_note) end,
      null);
  end if;
  return new;
end $function$;

-- crag_regular(p_area_id text) · may call: authenticated, service_role
CREATE OR REPLACE FUNCTION public.crag_regular(p_area_id text)
 RETURNS TABLE(user_id uuid, name text, username text, show_name boolean, avatar text, days integer, logs integer, last_day date, is_me boolean)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
#variable_conflict use_column
declare
  me uuid := auth.uid();
  a_path ltree;
begin
  if me is null then raise exception 'sign in to see the crag regular'; end if;
  select a.path into a_path from areas a where a.id = p_area_id;
  if a_path is null then return; end if;

  return query
  with people as (
    select p.id, case when p.show_name or p.id = me then p.name end as name, p.username, p.show_name, p.avatar
      from profiles p
     where (p.id = me or coalesce(p.show_on_ranks, true))
       and not profile_owner_blocked_me(p.id)
       and not exists (select 1 from blocked_users b where b.blocker = me and b.blocked = p.id)
  ),
  d as (
    select l.user_id,
           count(distinct l.date_climbed)::integer as days,
           count(*)::integer as logs,
           max(l.date_climbed) as last_day
      from climb_logs l
      join routes ro on ro.id = l.route_id
      join areas ra on ra.id = ro.area_id
     where ra.path <@ a_path
       and l.moderation = 'visible'
       and l.date_climbed is not null
       and l.date_climbed >= current_date - 90
       and l.date_climbed <= current_date + 1
       and lower(coalesce(l.tick_type, '')) <> 'conditions'
       and l.user_id in (select pe.id from people pe)
       and (l.user_id = me
            or l.trip_report_visibility = 'public'
            or (l.trip_report_visibility = 'friends' and are_friends(me, l.user_id))
            or (l.trip_report_visibility = 'crew' and l.crew_id in (
                  select cm.crew_id from crew_members cm where cm.user_id = me and cm.status = 'confirmed')))
     group by l.user_id
  )
  select pe.id, pe.name, pe.username, pe.show_name, pe.avatar, d.days, d.logs, d.last_day, (pe.id = me)
    from d
    join people pe on pe.id = d.user_id
   where d.days >= 2
   order by d.days desc, d.logs desc, d.last_day desc, pe.id
   limit 1;
end $function$;

-- crew_alignment(p_crew uuid) · may call: authenticated, service_role
CREATE OR REPLACE FUNCTION public.crew_alignment(p_crew uuid)
 RETURNS TABLE(member_count integer, done_ids uuid[], ready_ids uuid[], risk_conservative integer, risk_moderate integer, risk_aggressive integer, flag_fitness integer, flag_gear integer, flag_experience integer, flag_communication integer)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  v_min constant int := 2;  -- answers from OTHER members needed before any per-answer count is shown
begin
  if auth.uid() is null or not exists (
       select 1 from crew_members where crew_id = p_crew and user_id = auth.uid() and status = 'confirmed') then
    raise exception 'not a confirmed member of this crew';
  end if;
  return query
  with m as (
    select cm.user_id from crew_members cm
     where cm.crew_id = p_crew and cm.status = 'confirmed'
       and not exists (select 1 from blocked_users b
                        where (b.blocker = cm.user_id and b.blocked = auth.uid())
                           or (b.blocker = auth.uid() and b.blocked = cm.user_id))),
  a as (
    select s.user_id, s.risk_tolerance, s.answers, s.ready_at
      from crew_safety_answers s join m on m.user_id = s.user_id
     where s.crew_id = p_crew),
  n as (
    select a.*,
           case when a.answers->>'physical' ~ '^[0-9]+$' then (a.answers->>'physical')::int end as q_physical,
           case when a.answers->>'gear' ~ '^[0-9]+$' then (a.answers->>'gear')::int end as q_gear,
           case when a.answers->>'experience' ~ '^[0-9]+$' then (a.answers->>'experience')::int end as q_experience,
           case when a.answers->>'communication' ~ '^[0-9]+$' then (a.answers->>'communication')::int end as q_communication
      from a),
  k as (select (count(*) filter (where n.risk_tolerance is not null and n.user_id <> auth.uid()) >= v_min) as enough from n)
  select (select count(*)::int from m),
         coalesce((select array_agg(n.user_id order by n.user_id) from n where n.risk_tolerance is not null), '{}'::uuid[]),
         coalesce((select array_agg(n.user_id order by n.user_id) from n where n.ready_at is not null), '{}'::uuid[]),
         case when (select enough from k) then (select count(*)::int from n where n.risk_tolerance = 'conservative') else 0 end,
         case when (select enough from k) then (select count(*)::int from n where n.risk_tolerance = 'moderate') else 0 end,
         case when (select enough from k) then (select count(*)::int from n where n.risk_tolerance = 'aggressive') else 0 end,
         case when (select enough from k) then (select count(*)::int from n where n.q_physical >= 2) else 0 end,
         case when (select enough from k) then (select count(*)::int from n where n.q_gear >= 2) else 0 end,
         case when (select enough from k) then (select count(*)::int from n where n.q_experience >= 2) else 0 end,
         case when (select enough from k) then (select count(*)::int from n where n.q_communication >= 2) else 0 end;
end; $function$;

-- crew_answer_notice() · may call: service_role
CREATE OR REPLACE FUNCTION public.crew_answer_notice()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  v_me    uuid := auth.uid();
  v_org   uuid;
  v_place text;
begin
  if v_me is null or coalesce(current_setting('crew.closing_full', true), '') = 'on' then return null; end if;
  select c.created_by into v_org from crews c where c.id = old.crew_id;
  if v_org is null or v_org = old.user_id then return null; end if;
  if not exists (select 1 from profiles p where p.id = old.user_id) then return null; end if;
  if exists (select 1 from blocked_users b where (b.blocker = v_org and b.blocked = old.user_id)
                                              or (b.blocker = old.user_id and b.blocked = v_org)) then return null; end if;
  v_place := push_crew_place(old.crew_id);

  if tg_op = 'UPDATE' then
    if v_me = old.user_id then return null; end if;
    perform _notify(old.user_id, 'crew_joined', 'You’re in the ' || v_place || ' crew',
                    'Your request to join was accepted.', jsonb_build_object('crew', old.crew_id));
  elsif old.status = 'invited' and v_me = old.user_id then
    perform _notify(v_org, 'crew_invite_declined', push_name(old.user_id) || ' can’t join your ' || v_place || ' crew',
                    'They declined your invite.', jsonb_build_object('crew', old.crew_id));
  elsif old.status = 'pending' and v_me = v_org then
    perform _notify(old.user_id, 'crew_request_declined', 'You didn’t get a spot on the ' || v_place || ' crew',
                    'Look for another open crew, or start your own.', jsonb_build_object('crew', old.crew_id));
  end if;
  return null;
exception when others then  -- telling somebody must never refuse the answer itself
  raise warning 'crew_answer_notice: %', sqlerrm;
  return null;
end $function$;

-- crew_at_size(p_crew uuid, p_cap integer, p_except uuid) · may call: service_role
CREATE OR REPLACE FUNCTION public.crew_at_size(p_crew uuid, p_cap integer, p_except uuid DEFAULT NULL::uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select coalesce(p_cap, 0) > 0
     and (select count(*) from public.crew_members m
           where m.crew_id = p_crew and m.status = 'confirmed' and m.user_id is distinct from p_except) >= p_cap
$function$;

-- crew_close_if_full(p_crew uuid, p_tell_organizer boolean) · may call: service_role
CREATE OR REPLACE FUNCTION public.crew_close_if_full(p_crew uuid, p_tell_organizer boolean)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  c crews%rowtype;
  r record;
  v_place text;
  v_over boolean;
  v_closed int := 0;
  v_emails int := 0;
begin
  select * into c from crews where id = p_crew for update;
  if not found or not public.crew_at_size(p_crew, c.cap) then return; end if;
  v_place := push_crew_place(p_crew);
  v_over := coalesce(c.agreed_date::text, (select max(d) from jsonb_array_elements_text(c.dates) d), '9999') < (current_date - 1)::text;

  -- crew_answer_notice() (0681) would call the organizer's own accept a "no" to everybody else who asked.
  perform set_config('crew.closing_full', 'on', true);
  for r in delete from crew_members m where m.crew_id = p_crew and m.status in ('invited', 'pending') returning m.user_id, m.status loop
    v_closed := v_closed + 1;
    if not v_over and not exists (select 1 from blocked_users b where (b.blocker = c.created_by and b.blocked = r.user_id)
                                                                   or (b.blocker = r.user_id and b.blocked = c.created_by)) then
      perform _notify(r.user_id, 'crew_full', 'The ' || v_place || ' crew is full',
                      case when r.status = 'invited' then 'The spots went to the first climbers to say yes, so your invite is closed.'
                           else 'The spots are taken, so your request to join is closed.' end,
                      jsonb_build_object('crew', p_crew));
    end if;
  end loop;
  perform set_config('crew.closing_full', 'off', true);

  delete from crew_email_invites e where e.crew_id = p_crew and e.claimed_by is null;
  get diagnostics v_emails = row_count;
  v_closed := v_closed + v_emails;

  if v_closed > 0 and p_tell_organizer and not v_over then
    perform _notify(c.created_by, 'crew_filled', 'Your ' || v_place || ' crew is full',
                    case when v_closed = 1 then '1 invite or request nobody had answered was closed.'
                         else v_closed || ' invites and requests nobody had answered were closed.' end,
                    jsonb_build_object('crew', p_crew));
  end if;
end $function$;

-- crew_creator_joins() · may call: service_role
CREATE OR REPLACE FUNCTION public.crew_creator_joins()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
begin
  if new.created_by is not null
     and (tg_op = 'INSERT' or new.created_by is distinct from old.created_by) then
    perform set_config('crew.creator_joins', 'on', true);
    insert into public.crew_members (crew_id, user_id, status, invited_by)
    values (new.id, new.created_by, 'confirmed', new.created_by)
    on conflict (crew_id, user_id) do update set status = 'confirmed'
      where public.crew_members.status is distinct from 'confirmed';
    perform set_config('crew.creator_joins', 'off', true);
  end if;
  return new;
end
$function$;

-- crew_day_acks_default_rank() · may call: service_role
CREATE OR REPLACE FUNCTION public.crew_day_acks_default_rank()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
begin
  if new.rank is null and not exists (
    select 1 from public.crew_day_acks a
    where a.crew_id = new.crew_id and a.user_id = new.user_id and a.rank is null
  ) then
    select least(coalesce(max(a.rank), 0) + 1, 32767) into new.rank
      from public.crew_day_acks a
     where a.crew_id = new.crew_id and a.user_id = new.user_id;
  end if;
  return new;
end;
$function$;

-- crew_day_agreed(p_crew uuid, p_day text) · may call: service_role
CREATE OR REPLACE FUNCTION public.crew_day_agreed(p_crew uuid, p_day text)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select p_day is not null
     and exists (select 1 from public.crew_members m where m.crew_id = p_crew and m.status = 'confirmed')
     and not exists (select 1 from public.crew_members m
                      where m.crew_id = p_crew and m.status = 'confirmed'
                        and not exists (select 1 from public.crew_day_acks a
                                         where a.crew_id = p_crew and a.user_id = m.user_id and to_char(a.date, 'YYYY-MM-DD') = p_day));
$function$;

-- crew_day_has_come(p_crew uuid, p_day text) · may call: service_role
CREATE OR REPLACE FUNCTION public.crew_day_has_come(p_crew uuid, p_day text)
 RETURNS boolean
 LANGUAGE sql
 STABLE
 SET search_path TO 'public', 'pg_temp'
AS $function$ select case when p_day ~ '^\d{4}-\d{2}-\d{2}$' then public.crew_trip_local_today(p_crew) >= p_day::date else false end $function$;

-- crew_disbanded_notice() · may call: service_role
CREATE OR REPLACE FUNCTION public.crew_disbanded_notice()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
begin
  if coalesce(old.agreed_date::text, (select max(d) from jsonb_array_elements_text(old.dates) d), '9999') < (current_date - 1)::text then return old; end if;
  perform _notify(m.user_id, 'crew_disbanded', 'The ' || push_crew_place(old.id) || ' crew was disbanded',
                  'The organizer ended it, so this trip is off unless you start your own crew.',
                  case when old.agreed_date is null then null else jsonb_build_object('date', old.agreed_date) end)
     from crew_members m where m.crew_id = old.id and m.status = 'confirmed' and m.user_id is distinct from old.created_by;
  return old;
exception when others then  -- telling them must never refuse the delete itself
  raise warning 'crew_disbanded_notice: %', sqlerrm;
  return old;
end $function$;

-- crew_email_invites_respect_cap() · may call: service_role
CREATE OR REPLACE FUNCTION public.crew_email_invites_respect_cap()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  v_cap int;
begin
  select c.cap into v_cap from public.crews c where c.id = new.crew_id for update;
  if public.crew_at_size(new.crew_id, v_cap) then
    raise exception 'This crew is full'
      using errcode = 'P0001', hint = 'Raise the crew''s size to add more climbers.';
  end if;
  return new;
end $function$;

-- crew_float_filings_drop_on_leave() · may call: service_role
CREATE OR REPLACE FUNCTION public.crew_float_filings_drop_on_leave()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
begin
  delete from crew_float_filings where crew_id = old.crew_id and user_id = old.user_id;
  return old;
end;
$function$;

-- crew_hand_over(p_crew uuid, p_to uuid) · may call: authenticated, service_role
CREATE OR REPLACE FUNCTION public.crew_hand_over(p_crew uuid, p_to uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  v_uid uuid := auth.uid();
  v_crew public.crews%rowtype;
begin
  if v_uid is null then
    raise exception 'sign in to hand over a crew' using errcode = '42501';
  end if;
  select * into v_crew from public.crews where id = p_crew for update;
  if not found then
    raise exception 'crew not found' using errcode = 'P0002';
  end if;
  if v_crew.created_by is distinct from v_uid then
    raise exception 'only the crew''s organizer can hand it over' using errcode = '42501';
  end if;
  if p_to is null or p_to = v_uid then
    raise exception 'pick another member of the crew' using errcode = '22023';
  end if;
  if not exists (
    select 1 from public.crew_members m
    where m.crew_id = p_crew and m.user_id = p_to and m.status = 'confirmed'
  ) then
    raise exception 'only a confirmed member of the crew can become its organizer' using errcode = '22023';
  end if;
  if not private.is_active_user(p_to) then
    raise exception 'that climber cannot organize a crew right now' using errcode = '22023';
  end if;

  update public.crews set created_by = p_to where id = p_crew;
  update public.crew_members set invited_by = p_to where crew_id = p_crew and invited_by = v_uid;
  update public.crew_email_invites set invited_by = p_to where crew_id = p_crew and invited_by = v_uid;
end;
$function$;

-- crew_is_private(p_crew uuid) · may call: authenticated, service_role
CREATE OR REPLACE FUNCTION public.crew_is_private(p_crew uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select coalesce((select c.private from crews c where c.id = p_crew), true);
$function$;

-- crew_keep_day_while_reportable() · may call: service_role
CREATE OR REPLACE FUNCTION public.crew_keep_day_while_reportable()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare d date;
begin
  if auth.uid() is null or new.agreed_date is not distinct from old.agreed_date then return new; end if;
  if old.agreed_date is null or old.agreed_date !~ '^\d{4}-\d{2}-\d{2}$' then return new; end if;
  d := old.agreed_date::date;
  if not public.crew_trip_open(old.id, d) or not public.crew_trip_has_others(old.id, old.created_by, d) then return new; end if;
  raise exception 'This crew''s day has come, so it stays % until its trip reports close on %.', to_char(d, 'Mon DD'), to_char(d + 14, 'Mon DD')
    using errcode = 'P0001';
end $function$;

-- crew_keep_while_reportable() · may call: service_role
CREATE OR REPLACE FUNCTION public.crew_keep_while_reportable()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare d date;
begin
  if auth.uid() is null or old.created_by is null or not exists (select 1 from public.profiles where id = old.created_by) then return old; end if;
  if old.agreed_date is null or old.agreed_date !~ '^\d{4}-\d{2}-\d{2}$' then return old; end if;
  d := old.agreed_date::date;
  if not public.crew_trip_open(old.id, d) or not public.crew_trip_has_others(old.id, old.created_by, d) then return old; end if;
  raise exception 'This crew can be reported on until %, so it can''t be disbanded until then. It moves to Past crews by itself.', to_char(d + 14, 'Mon DD')
    using errcode = 'P0001';
end $function$;

-- crew_member_demoted() · may call: service_role
CREATE OR REPLACE FUNCTION public.crew_member_demoted()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
begin
  if old.status = 'confirmed' and new.status is distinct from 'confirmed' then perform public.crew_record_departure(old.crew_id, old.user_id); end if;
  return new;
end $function$;

-- crew_member_departed() · may call: service_role
CREATE OR REPLACE FUNCTION public.crew_member_departed()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
begin
  if old.status is distinct from 'confirmed' then return old; end if;
  perform public.crew_record_departure(old.crew_id, old.user_id);
  return old;
end $function$;

-- crew_member_fills_crew() · may call: service_role
CREATE OR REPLACE FUNCTION public.crew_member_fills_crew()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
begin
  if tg_op = 'INSERT' or old.status is distinct from 'confirmed' then
    perform public.crew_close_if_full(new.crew_id, true);
  end if;
  return null;
end $function$;

-- crew_member_gone() · may call: service_role
CREATE OR REPLACE FUNCTION public.crew_member_gone()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  me uuid := auth.uid();
  c crews%rowtype;
  v_items text[];
begin
  if old.status is distinct from 'confirmed' then return null; end if;
  select * into c from crews where id = old.crew_id;
  if not found then return null; end if;  -- the crew itself went; crew_disbanded_notice tells everyone

  -- The list belongs to the crew: what they added stays, on the organizer's row. What they were BRINGING goes with them.
  select coalesce(array_agg(g order by i), '{}') into v_items
    from unnest(old.gear_extras) with ordinality u(g, i)
   where not exists (select 1 from crew_members m, unnest(m.gear_extras) x where m.crew_id = old.crew_id and lower(x) = lower(g));
  if cardinality(v_items) > 0 then
    update crew_members m
       set gear_extras = m.gear_extras || v_items,
           gear_wanted = coalesce((select jsonb_object_agg(w.key, w.value) from jsonb_each(old.gear_wanted) w
                                    where w.key = any (select lower(v) from unnest(v_items) v)), '{}'::jsonb) || m.gear_wanted
     where m.crew_id = old.crew_id and m.user_id = c.created_by;
  end if;

  -- A trip that is over is not news.
  if coalesce(c.agreed_date::text, (select max(d) from jsonb_array_elements_text(c.dates) d), '9999') < (current_date - 1)::text then return null; end if;
  if me is not null and me <> old.user_id then
    perform _notify(old.user_id, 'crew_removed', 'You’re no longer on the ' || push_crew_place(c.id) || ' crew',
                    'Most of the crew agreed to the change.', null);
  else
    perform _notify(m.user_id, 'crew_member_left', push_name(old.user_id) || ' left your ' || push_crew_place(c.id) || ' crew',
                    'Check your party size, gear and rides.', jsonb_build_object('crew', c.id))
       from crew_members m where m.crew_id = c.id and m.status = 'confirmed' and m.user_id <> old.user_id;
  end if;
  return null;
exception when others then  -- telling the crew must never stop somebody leaving it
  raise warning 'crew_member_gone: %', sqlerrm;
  return null;
end $function$;

-- crew_member_rejoined() · may call: service_role
CREATE OR REPLACE FUNCTION public.crew_member_rejoined()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
begin
  if new.status = 'confirmed' then delete from public.crew_departures where crew_id = new.crew_id and user_id = new.user_id; end if;
  return new;
end $function$;

-- crew_member_stamp_confirmed() · may call: service_role
CREATE OR REPLACE FUNCTION public.crew_member_stamp_confirmed()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_temp'
AS $function$
begin
  if new.status = 'confirmed' and (tg_op = 'INSERT' or old.status is distinct from 'confirmed') then new.confirmed_at := now(); end if;
  if new.status is distinct from 'confirmed' then new.confirmed_at := null; end if;
  return new;
end $function$;

-- crew_members_lock_identity() · may call: anon, authenticated, public, service_role
CREATE OR REPLACE FUNCTION public.crew_members_lock_identity()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_temp'
AS $function$
begin
  if current_user in ('authenticated', 'anon')
     and (new.invited_by is distinct from old.invited_by
          or new.crew_id is distinct from old.crew_id
          or new.user_id is distinct from old.user_id) then
    raise exception 'that part of a crew membership cannot be changed' using errcode = '42501';
  end if;
  return new;
end $function$;

-- crew_members_only_self_confirms() · may call: anon, authenticated, public, service_role
CREATE OR REPLACE FUNCTION public.crew_members_only_self_confirms()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_temp'
AS $function$
begin
  if new.status = 'confirmed'
     and auth.uid() is not null
     and auth.uid() <> new.user_id
     and (tg_op = 'INSERT' or old.status is distinct from 'confirmed')
     and (tg_op = 'INSERT' or old.status is distinct from 'pending')
     and coalesce(current_setting('crew.creator_joins', true), '') <> 'on'
  then
    raise exception 'Only the climber themselves can accept a crew invite'
      using errcode = '42501';
  end if;
  return new;
end
$function$;

-- crew_members_respect_cap() · may call: service_role
CREATE OR REPLACE FUNCTION public.crew_members_respect_cap()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  v_cap int;
begin
  if tg_op = 'UPDATE' and (old.status = 'confirmed' or new.status is not distinct from old.status) then
    return new;  -- already in, or nothing changed
  end if;
  if coalesce(current_setting('crew.creator_joins', true), '') = 'on' then
    return new;  -- the organizer's own row
  end if;
  select c.cap into v_cap from public.crews c where c.id = new.crew_id for update;
  if not public.crew_at_size(new.crew_id, v_cap, new.user_id) then
    return new;
  end if;
  -- Claiming an email invite (0070, 0076) as the crew fills: write nothing, and never raise. At sign-up a raise here
  -- would refuse the ACCOUNT.
  if tg_op = 'INSERT' and new.status = 'invited'
     and (auth.uid() = new.user_id or (auth.uid() is null and pg_trigger_depth() > 1)) then
    return null;
  end if;
  raise exception 'This crew is full'
    using errcode = 'P0001', hint = 'Raise the crew''s size to add more climbers.';
end $function$;

-- crew_propose_day(p_crew uuid, p_date date) · may call: authenticated, service_role
CREATE OR REPLACE FUNCTION public.crew_propose_day(p_crew uuid, p_date date)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  v_uid uuid := auth.uid();
  v_crew public.crews%rowtype;
  v_key text := to_char(p_date, 'YYYY-MM-DD');
begin
  if auth.uid() is not null and not public.is_active_user(auth.uid()) then
    raise exception 'This account cannot post right now.' using errcode = '42501';
  end if;
  if v_uid is null then
    raise exception 'sign in to propose a day' using errcode = '42501';
  end if;
  select * into v_crew from public.crews where id = p_crew for update;
  if not found then
    raise exception 'crew not found' using errcode = 'P0002';
  end if;
  if v_crew.created_by is distinct from v_uid and not exists (
    select 1 from public.crew_members m
    where m.crew_id = p_crew and m.user_id = v_uid and m.status = 'confirmed'
  ) then
    raise exception 'only the crew''s members can propose a day' using errcode = '42501';
  end if;
  if p_date is null or p_date < current_date - 1 then
    raise exception 'pick today or a later day' using errcode = '22023';
  end if;
  if coalesce(v_crew.dates, '[]'::jsonb) ? v_key then
    -- Already proposed: still say the caller can make it, nothing else changes.
    insert into public.crew_day_acks (crew_id, user_id, date) values (p_crew, v_uid, p_date)
      on conflict do nothing;
    return;
  end if;
  if jsonb_array_length(coalesce(v_crew.dates, '[]'::jsonb)) >= 10 then
    raise exception 'a crew can have at most 10 proposed days — take one back first' using errcode = '22023';
  end if;
  update public.crews
     set dates = (select coalesce(jsonb_agg(d order by d), '[]'::jsonb)
                    from (select jsonb_array_elements_text(coalesce(v_crew.dates, '[]'::jsonb)) as d
                          union select v_key) s),
         date_proposers = coalesce(date_proposers, '{}'::jsonb) || jsonb_build_object(v_key, v_uid::text)
   where id = p_crew;
  -- Putting a day forward says you can make it.
  insert into public.crew_day_acks (crew_id, user_id, date) values (p_crew, v_uid, p_date)
    on conflict do nothing;
end;
$function$;

-- crew_rank_day(p_crew uuid, p_date date, p_rank integer) · may call: authenticated, service_role
CREATE OR REPLACE FUNCTION public.crew_rank_day(p_crew uuid, p_date date, p_rank integer)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  v_uid uuid := auth.uid();
  v_crew public.crews%rowtype;
  v_key text := to_char(p_date, 'YYYY-MM-DD');
begin
  if auth.uid() is not null and not public.is_active_user(auth.uid()) then
    raise exception 'This account cannot post right now.' using errcode = '42501';
  end if;
  if v_uid is null then
    raise exception 'sign in to order the crew''s days' using errcode = '42501';
  end if;
  select * into v_crew from public.crews where id = p_crew;
  if not found then
    raise exception 'crew not found' using errcode = 'P0002';
  end if;
  if v_crew.created_by is distinct from v_uid and not exists (
    select 1 from public.crew_members m
    where m.crew_id = p_crew and m.user_id = v_uid and m.status = 'confirmed'
  ) then
    raise exception 'only the crew''s members can order its days' using errcode = '42501';
  end if;
  if p_date is null or not (coalesce(v_crew.dates, '[]'::jsonb) ? v_key) then
    raise exception 'that day is not one of the crew''s proposed days' using errcode = '22023';
  end if;
  if p_rank is null or p_rank < 1 or p_rank > 10 then
    raise exception 'a day''s place is between 1 and 10' using errcode = '22023';
  end if;

  -- Ordering a day says you can make it.
  insert into public.crew_day_acks (crew_id, user_id, date) values (p_crew, v_uid, p_date)
    on conflict do nothing;

  -- The caller's other days keep their order (unranked ones after the ranked, by date); this day is
  -- put at p_rank, or at the end when p_rank is past it, and everything is renumbered 1..n.
  with ordered as (
    select a.date, row_number() over (order by a.rank nulls last, a.date) as pos
      from public.crew_day_acks a
     where a.crew_id = p_crew and a.user_id = v_uid and a.date <> p_date
  ), cnt as (
    select count(*)::int as n from ordered
  ), placed as (
    select o.date, case when o.pos >= least(p_rank, c.n + 1) then o.pos + 1 else o.pos end as r
      from ordered o cross join cnt c
    union all
    select p_date, least(p_rank, c.n + 1) from cnt c
  )
  update public.crew_day_acks a
     set rank = p.r::smallint
    from placed p
   where a.crew_id = p_crew and a.user_id = v_uid and a.date = p.date;
end;
$function$;

-- crew_reads_server_time() · may call: anon, authenticated, public, service_role
CREATE OR REPLACE FUNCTION public.crew_reads_server_time()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_temp'
AS $function$
begin
  if auth.uid() is not null then
    new.last_read_at := now();
  end if;
  return new;
end;
$function$;

-- crew_ready_ids(p_crews uuid[]) · may call: authenticated, service_role
CREATE OR REPLACE FUNCTION public.crew_ready_ids(p_crews uuid[])
 RETURNS TABLE(crew_id uuid, ready_ids uuid[])
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select c.crew_id,
         coalesce((select array_agg(s.user_id order by s.user_id)
                     from crew_safety_answers s
                     join crew_members cm on cm.crew_id = s.crew_id and cm.user_id = s.user_id and cm.status = 'confirmed'
                    where s.crew_id = c.crew_id and s.ready_at is not null
                      and not exists (select 1 from blocked_users b
                                       where (b.blocker = s.user_id and b.blocked = auth.uid())
                                          or (b.blocker = auth.uid() and b.blocked = s.user_id))),
                  '{}'::uuid[])
    from (select distinct unnest(p_crews[1:200]) as crew_id) c
   where auth.uid() is not null
     and exists (select 1 from crew_members me
                  where me.crew_id = c.crew_id and me.user_id = auth.uid() and me.status = 'confirmed');
$function$;

-- crew_recap(p_crew uuid) · may call: authenticated, service_role
CREATE OR REPLACE FUNCTION public.crew_recap(p_crew uuid)
 RETURNS TABLE(about_id uuid, departed boolean, my_outcome text, trip_date date, is_open boolean, their_reply text, their_note text)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare me uuid := auth.uid(); d date; o boolean;
begin
  if me is null then return; end if;
  d := public.crew_trip_day(p_crew);
  if d is null or not public.crew_trip_was_on(p_crew, me, d) then return; end if;
  o := public.crew_trip_open(p_crew, d);
  return query
    with mates as (
      select m.user_id as uid, false as gone from public.crew_members m where m.crew_id = p_crew and m.status = 'confirmed' and m.user_id <> me
        and public.crew_trip_on_roster(p_crew, m.user_id, d)
      union
      select x.user_id, true from public.crew_departures x where x.crew_id = p_crew and x.agreed_date = d and x.user_id <> me
        and public.crew_trip_on_roster(p_crew, x.user_id, d)
        and not exists (select 1 from public.crew_members m2 where m2.crew_id = p_crew and m2.user_id = x.user_id and m2.status = 'confirmed')
    )
    select mates.uid, mates.gone, r.outcome, d, o, y.reply, y.note
      from mates
      left join public.crew_trip_reports r on r.trip_crew = p_crew and r.trip_date = d and r.reporter_id = me and r.about_id = mates.uid
      left join lateral (select * from public.crew_trip_reply_for(r)) y on r.id is not null
    union all
    select null::uuid, false, r.outcome, d, o, null::text, null::text
      from public.crew_trip_reports r where r.trip_crew = p_crew and r.trip_date = d and r.reporter_id = me and r.about_id is null;
end $function$;

-- crew_record_departure(p_crew uuid, p_user uuid) · may call: service_role
CREATE OR REPLACE FUNCTION public.crew_record_departure(p_crew uuid, p_user uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare d text; me uuid := auth.uid();
begin
  if me is null then return; end if;
  if not exists (select 1 from public.profiles where id = p_user) then return; end if;
  select c.agreed_date into d from public.crews c where c.id = p_crew;
  if d is null or d !~ '^\d{4}-\d{2}-\d{2}$' then return; end if;
  if public.crew_trip_local_today(p_crew) > d::date + 14 then return; end if;
  if me is distinct from p_user and now() < public.crew_trip_start(p_crew, d::date) then return; end if;
  insert into public.crew_departures (crew_id, user_id, agreed_date, removed_by_other) values (p_crew, p_user, d::date, me is distinct from p_user)
  on conflict (crew_id, user_id, agreed_date) do update set left_at = now(), removed_by_other = excluded.removed_by_other;
end $function$;

-- crew_remind_invitee(p_crew uuid, p_user uuid) · may call: authenticated, service_role
CREATE OR REPLACE FUNCTION public.crew_remind_invitee(p_crew uuid, p_user uuid)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  me uuid := auth.uid();
  v_place text;
begin
  if me is null then raise exception 'sign in to send a reminder' using errcode = '42501'; end if;
  if not public.is_active_user(me) then
    raise exception 'This account cannot post right now.' using errcode = '42501';
  end if;
  if not exists (select 1 from crew_members m where m.crew_id = p_crew and m.user_id = me and m.status = 'confirmed') then
    raise exception 'only someone in the crew can send a reminder' using errcode = '42501';
  end if;
  -- Locked, so two members reminding at once send one.
  perform 1 from crew_members m where m.crew_id = p_crew and m.user_id = p_user and m.status = 'invited' for update;
  if not found then
    raise exception 'They have already answered this invite.' using errcode = '22023';
  end if;
  if exists (select 1 from user_notices n where n.user_id = p_user and n.kind = 'crew_reminder'
               and n.link ->> 'crew' = p_crew::text and n.created_at > now() - interval '1 day') then
    return false;
  end if;
  -- Somebody they blocked or restricted (0270) reaches them quietly, and is not told so.
  if exists (select 1 from blocked_users b where (b.blocker = p_user and b.blocked = me) or (b.blocker = me and b.blocked = p_user))
     or exists (select 1 from restricted_users r where r.restrictor = p_user and r.restricted = me) then
    return true;
  end if;
  v_place := push_crew_place(p_crew);
  perform _notify(p_user, 'crew_reminder', push_name(me) || ' is waiting for your answer',
                  'You’re invited to the ' || v_place || ' crew. Accept or decline it in Requests.', jsonb_build_object('crew', p_crew));
  if not push_sent_lately(p_user, 'cremind-' || p_crew) then
    perform push_enqueue(p_user, 'crew', me, push_name(me), 'Is waiting for your answer on the ' || v_place || ' crew',
                         '?push=requests', 'cremind-' || p_crew);
  end if;
  return true;
end $function$;

-- crew_removal_votes_drop_stale() · may call: service_role
CREATE OR REPLACE FUNCTION public.crew_removal_votes_drop_stale()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
begin
  if old.status is distinct from 'confirmed' then return null; end if;
  if tg_op = 'UPDATE' and new.status = 'confirmed' then return null; end if;
  delete from public.crew_removal_votes
   where crew_id = old.crew_id and (target_id = old.user_id or voter_id = old.user_id);
  return null;
end;
$function$;

-- crew_rides_drop_on_leave() · may call: service_role
CREATE OR REPLACE FUNCTION public.crew_rides_drop_on_leave()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
begin
  delete from crew_rides where crew_id = old.crew_id and user_id = old.user_id;
  return old;
end;
$function$;

-- crew_safety_touched() · may call: service_role
CREATE OR REPLACE FUNCTION public.crew_safety_touched()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
begin
  update crews set safety_rev = safety_rev + 1 where id = coalesce(new.crew_id, old.crew_id);
  return null;
end $function$;

-- crew_settle_day_after_change() · may call: service_role
CREATE OR REPLACE FUNCTION public.crew_settle_day_after_change()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare cid uuid; c public.crews%rowtype; base text; v text; auto boolean;
begin
  cid := case when tg_op = 'DELETE' then old.crew_id else new.crew_id end;
  select * into c from public.crews where id = cid;
  if not found or c.date_forced or public.crew_day_has_come(cid, c.agreed_date) then return null; end if;
  base := case when c.date_auto then null else c.agreed_date end;
  v := public.crew_settled_day(cid, c.dates, base);
  auto := v is not null and v is distinct from base;
  if v is distinct from c.agreed_date or auto is distinct from c.date_auto then
    update public.crews set agreed_date = v, date_auto = auto where id = cid;
  end if;
  return null;
end $function$;

-- crew_settle_day_on_row() · may call: service_role
CREATE OR REPLACE FUNCTION public.crew_settle_day_on_row()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare base text; v text;
begin
  if new.date_forced then new.date_auto := false; return new; end if;
  if new.agreed_date is not distinct from old.agreed_date and public.crew_day_has_come(old.id, old.agreed_date) then return new; end if;
  -- A day WRITTEN as a pick stands as written: the app offers Pick this day only on a day everyone can make, and a
  -- day set by hand (the SQL editor, a fixture) must not be silently overwritten. The ticks move it later if they
  -- stop agreeing (crew_settle_day_after_change).
  if new.agreed_date is distinct from old.agreed_date and new.agreed_date is not null and not new.date_auto then return new; end if;
  base := case when new.date_auto then null else new.agreed_date end;   -- a settled day is worked out again; a picked one may win
  v := public.crew_settled_day(new.id, new.dates, base);
  new.agreed_date := v;
  new.date_auto := v is not null and v is distinct from base;
  return new;
end $function$;

-- crew_settled_day(p_crew uuid, p_dates jsonb, p_stored text) · may call: service_role
CREATE OR REPLACE FUNCTION public.crew_settled_day(p_crew uuid, p_dates jsonb, p_stored text)
 RETURNS text
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  with dl as (select case when jsonb_typeof(p_dates) = 'array' then p_dates else '[]'::jsonb end as j),
  -- the days on the table: the proposed days, or the stored day alone when none are listed (agreedDate's `ds`)
  ds as (
    select distinct d from dl, jsonb_array_elements_text(dl.j) d where jsonb_array_length(dl.j) > 0
    union
    select p_stored from dl where jsonb_array_length(dl.j) = 0 and p_stored is not null
  ),
  fulld as (select d from ds where public.crew_day_agreed(p_crew, d)),
  -- each member's position for each day they ordered (dayRankPos): by rank, then by date
  pos as (
    select a.user_id, to_char(a.date, 'YYYY-MM-DD') as d,
           row_number() over (partition by a.user_id order by a.rank, to_char(a.date, 'YYYY-MM-DD') collate "C") as p
      from public.crew_day_acks a where a.crew_id = p_crew and a.rank > 0
  ),
  lastp as (select greatest(jsonb_array_length(dl.j), 1) + 1 as n from dl)
  select case
    when public.crew_day_agreed(p_crew, p_stored) then p_stored
    else (select f.d from fulld f
           order by (select sum(coalesce(pos.p, (select n from lastp)))
                       from public.crew_members m
                       left join pos on pos.user_id = m.user_id and pos.d = f.d
                      where m.crew_id = p_crew and m.status = 'confirmed'),
                    f.d collate "C"
           limit 1)
  end;
$function$;

-- crew_share_preview(p_token uuid) · may call: anon, authenticated, service_role
CREATE OR REPLACE FUNCTION public.crew_share_preview(p_token uuid)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  with c as (
    select cr.*
      from crews cr
     where cr.share_token = p_token
       and cr.share_on
       and not cr.dismissed
       and not cr.private
  ),
  last_day as (
    select coalesce(
             case when c.agreed_date ~ '^\d{4}-\d{2}-\d{2}$' then c.agreed_date::date end,
             (select max(x::date) from jsonb_array_elements_text(c.dates) x where x ~ '^\d{4}-\d{2}-\d{2}$')
           ) as d
      from c
  ),
  ids as (
    select c.created_by as user_id from c where c.created_by is not null
    union
    select cm.user_id from c join crew_members cm on cm.crew_id = c.id and cm.status = 'confirmed'
  ),
  people as (
    select p.name, p.show_name from ids join profiles p on p.id = ids.user_id
  )
  select case
    when not exists (select 1 from c) then null
    when (select d from last_day) is not null and (select d from last_day) < current_date - 1 then null
    else jsonb_build_object(
      'crew_id',     (select id from c),
      'route_id',    (select route_id from c),
      'area_id',     (select area_id from c),
      'discipline',  (select discipline from c),
      'dates',       (select dates from c),
      'agreed_date', (select agreed_date from c),
      'cap',         (select cap from c),
      'going',       (select count(*) from ids),
      'first_names', (select coalesce(jsonb_agg(split_part(btrim(name), ' ', 1)), '[]'::jsonb)
                        from people where show_name and coalesce(btrim(name), '') <> ''),
      'place_name',  coalesce((select r.name from c join routes r on r.id = c.route_id),
                              (select a.name from c join areas a on a.id = c.area_id))
    )
  end;
$function$;

-- crew_size_fills_crew() · may call: service_role
CREATE OR REPLACE FUNCTION public.crew_size_fills_crew()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
begin
  perform public.crew_close_if_full(new.id, false);
  return null;
end $function$;

-- crew_trip_day(p_crew uuid) · may call: service_role
CREATE OR REPLACE FUNCTION public.crew_trip_day(p_crew uuid)
 RETURNS date
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select case when c.agreed_date ~ '^\d{4}-\d{2}-\d{2}$' then c.agreed_date::date end from public.crews c where c.id = p_crew;
$function$;

-- crew_trip_fixed(d date) · may call: service_role
CREATE OR REPLACE FUNCTION public.crew_trip_fixed(d date)
 RETURNS boolean
 LANGUAGE sql
 STABLE
 SET search_path TO 'public', 'pg_temp'
AS $function$ select d is not null and public.crew_trip_today_earliest() >= d and public.crew_trip_today() <= d + 14 $function$;

-- crew_trip_has_others(p_crew uuid, p_owner uuid, d date) · may call: service_role
CREATE OR REPLACE FUNCTION public.crew_trip_has_others(p_crew uuid, p_owner uuid, d date)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select exists (select 1 from public.crew_members m where m.crew_id = p_crew and m.status = 'confirmed' and m.user_id is distinct from p_owner
                   and public.crew_trip_on_roster(p_crew, m.user_id, d))
      or exists (select 1 from public.crew_departures x where x.crew_id = p_crew and x.agreed_date = d and x.user_id is distinct from p_owner
                   and public.crew_trip_on_roster(p_crew, x.user_id, d));
$function$;

-- crew_trip_local_today(p_crew uuid) · may call: service_role
CREATE OR REPLACE FUNCTION public.crew_trip_local_today(p_crew uuid)
 RETURNS date
 LANGUAGE sql
 STABLE
 SET search_path TO 'public', 'pg_temp'
AS $function$ select ((now() at time zone 'utc') + make_interval(hours => public.crew_trip_offset(p_crew)))::date $function$;

-- crew_trip_offset(p_crew uuid) · may call: service_role
CREATE OR REPLACE FUNCTION public.crew_trip_offset(p_crew uuid)
 RETURNS integer
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select greatest(-12, least(14, round(coalesce(
           (select r.lng from public.crews c join public.routes r on r.id = c.route_id where c.id = p_crew),
           (select a.lng from public.crews c join public.routes r on r.id = c.route_id join public.areas a on a.id = r.area_id where c.id = p_crew),
           (select a.lng from public.crews c join public.areas a on a.id = c.area_id where c.id = p_crew),
           (select p.lng from public.crews c
              join public.areas a on a.id = coalesce(c.area_id, (select r.area_id from public.routes r where r.id = c.route_id))
              join public.areas p on p.path @> a.path and p.lng is not null
             where c.id = p_crew order by nlevel(p.path) desc limit 1),
           (select c.meet_lng from public.crews c where c.id = p_crew),
           -105) / 15.0)))::integer;   -- no coordinate anywhere: the catalog is North American, so mountain time
$function$;

-- crew_trip_on_roster(p_crew uuid, p_user uuid, d date) · may call: service_role
CREATE OR REPLACE FUNCTION public.crew_trip_on_roster(p_crew uuid, p_user uuid, d date)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select public.crew_trip_was_on(p_crew, p_user, d)
      or exists (select 1 from public.crew_departures x where x.crew_id = p_crew and x.user_id = p_user and x.agreed_date = d
                   and not x.removed_by_other
                   and x.left_at >= public.crew_trip_start(p_crew, d) - interval '14 days'
                   and x.left_at <  public.crew_trip_start(p_crew, d));
$function$;

-- crew_trip_open(p_crew uuid, d date) · may call: service_role
CREATE OR REPLACE FUNCTION public.crew_trip_open(p_crew uuid, d date)
 RETURNS boolean
 LANGUAGE sql
 STABLE
 SET search_path TO 'public', 'pg_temp'
AS $function$ select d is not null and public.crew_trip_local_today(p_crew) between d and d + 14 $function$;

-- crew_trip_reply_for(r crew_trip_reports) · may call: service_role
CREATE OR REPLACE FUNCTION public.crew_trip_reply_for(r crew_trip_reports)
 RETURNS crew_trip_replies
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select y.* from public.crew_trip_replies y
   where y.trip_crew = r.trip_crew and y.trip_date = r.trip_date and y.reporter_id = r.reporter_id and y.about_id = r.about_id and y.outcome = r.outcome
   limit 1;
$function$;

-- crew_trip_report_revealed(r crew_trip_reports) · may call: service_role
CREATE OR REPLACE FUNCTION public.crew_trip_report_revealed(r crew_trip_reports)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select r.updated_at < now() - interval '7 days'
      or exists (select 1 from public.crew_trip_reports m where m.trip_crew = r.trip_crew and m.trip_date = r.trip_date and m.reporter_id = r.about_id);
$function$;

-- crew_trip_report_trip_key() · may call: service_role
CREATE OR REPLACE FUNCTION public.crew_trip_report_trip_key()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_temp'
AS $function$
begin
  new.trip_crew := coalesce(new.trip_crew, new.crew_id, new.id);
  return new;
end $function$;

-- crew_trip_start(p_crew uuid, d date) · may call: service_role
CREATE OR REPLACE FUNCTION public.crew_trip_start(p_crew uuid, d date)
 RETURNS timestamp with time zone
 LANGUAGE sql
 STABLE
 SET search_path TO 'public', 'pg_temp'
AS $function$ select (d::timestamp - make_interval(hours => public.crew_trip_offset(p_crew))) at time zone 'utc' $function$;

-- crew_trip_today() · may call: service_role
CREATE OR REPLACE FUNCTION public.crew_trip_today()
 RETURNS date
 LANGUAGE sql
 STABLE
 SET search_path TO 'public', 'pg_temp'
AS $function$ select ((now() at time zone 'utc') - interval '12 hours')::date $function$;

-- crew_trip_today_earliest() · may call: service_role
CREATE OR REPLACE FUNCTION public.crew_trip_today_earliest()
 RETURNS date
 LANGUAGE sql
 STABLE
 SET search_path TO 'public', 'pg_temp'
AS $function$ select ((now() at time zone 'utc') + interval '14 hours')::date $function$;

-- crew_trip_was_on(p_crew uuid, p_user uuid, d date) · may call: service_role
CREATE OR REPLACE FUNCTION public.crew_trip_was_on(p_crew uuid, p_user uuid, d date)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select exists (select 1 from public.crew_members m where m.crew_id = p_crew and m.user_id = p_user and m.status = 'confirmed'
                   and coalesce(m.confirmed_at, m.joined_at, now()) < public.crew_trip_start(p_crew, d + 1))
      or exists (select 1 from public.crew_departures x where x.crew_id = p_crew and x.user_id = p_user and x.agreed_date = d
                   and x.left_at >= public.crew_trip_start(p_crew, d));
$function$;

-- crew_unpropose_day(p_crew uuid, p_date date) · may call: authenticated, service_role
CREATE OR REPLACE FUNCTION public.crew_unpropose_day(p_crew uuid, p_date date)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  v_uid uuid := auth.uid();
  v_crew public.crews%rowtype;
  v_key text := to_char(p_date, 'YYYY-MM-DD');
begin
  if v_uid is null then
    raise exception 'sign in to change the crew''s days' using errcode = '42501';
  end if;
  select * into v_crew from public.crews where id = p_crew for update;
  if not found then
    raise exception 'crew not found' using errcode = 'P0002';
  end if;
  if v_crew.created_by is distinct from v_uid
     and coalesce(v_crew.date_proposers ->> v_key, '') <> v_uid::text then
    raise exception 'only the climber who proposed this day, or the organiser, can take it back' using errcode = '42501';
  end if;
  -- The proposer may have left the crew since; a non-member proposer cannot act on it any more.
  if v_crew.created_by is distinct from v_uid and not exists (
    select 1 from public.crew_members m
    where m.crew_id = p_crew and m.user_id = v_uid and m.status = 'confirmed'
  ) then
    raise exception 'only the crew''s members can change its days' using errcode = '42501';
  end if;
  update public.crews
     set dates = (select coalesce(jsonb_agg(d order by d), '[]'::jsonb)
                    from jsonb_array_elements_text(coalesce(v_crew.dates, '[]'::jsonb)) as d
                   where d <> v_key),
         date_proposers = coalesce(date_proposers, '{}'::jsonb) - v_key,
         agreed_date = case when agreed_date = v_key then null else agreed_date end,
         date_forced = case when agreed_date = v_key then false else date_forced end
   where id = p_crew;
  delete from public.crew_day_acks where crew_id = p_crew and date = p_date;
end;
$function$;

-- crew_unvote_remove(p_crew uuid, p_target uuid) · may call: authenticated, service_role
CREATE OR REPLACE FUNCTION public.crew_unvote_remove(p_crew uuid, p_target uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
begin
  if auth.uid() is null then
    raise exception 'sign in to change your vote' using errcode = '42501';
  end if;
  delete from public.crew_removal_votes
   where crew_id = p_crew and target_id = p_target and voter_id = auth.uid();
end;
$function$;

-- crew_visible_to_me(p_crew uuid) · may call: anon, authenticated, service_role
CREATE OR REPLACE FUNCTION public.crew_visible_to_me(p_crew uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select exists (
    select 1 from crews c
     where c.id = p_crew
       and (c.created_by = auth.uid()
            or exists (select 1 from crew_members m where m.crew_id = c.id and m.user_id = auth.uid()))
  );
$function$;

-- crew_vote_remove(p_crew uuid, p_target uuid) · may call: authenticated, service_role
CREATE OR REPLACE FUNCTION public.crew_vote_remove(p_crew uuid, p_target uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  v_uid uuid := auth.uid();
  v_crew public.crews%rowtype;
  v_votes int;
  v_eligible int;
  v_needed int;
begin
  if auth.uid() is not null and not public.is_active_user(auth.uid()) then
    raise exception 'This account cannot post right now.' using errcode = '42501';
  end if;
  if v_uid is null then
    raise exception 'sign in to vote' using errcode = '42501';
  end if;
  -- One vote at a time per crew: the count and the delete below must see the same votes.
  select * into v_crew from public.crews where id = p_crew for update;
  if not found then
    raise exception 'crew not found' using errcode = 'P0002';
  end if;
  if not exists (select 1 from public.crew_members m
                 where m.crew_id = p_crew and m.user_id = v_uid and m.status = 'confirmed') then
    raise exception 'only someone in the crew can vote on who is in it' using errcode = '42501';
  end if;
  if p_target is null or p_target = v_uid then
    raise exception 'to leave the crew, use Leave crew' using errcode = '22023';
  end if;
  if p_target = v_crew.created_by then
    raise exception 'the organizer can''t be voted out — they can hand the crew over or leave' using errcode = '22023';
  end if;
  -- THE OWNER'S RULE, held here too: someone who has not said they are in is not voted on. The organizer
  -- withdraws an invite, and declines a request to join.
  if not exists (select 1 from public.crew_members m
                 where m.crew_id = p_crew and m.user_id = p_target and m.status = 'confirmed') then
    raise exception 'they haven''t said they''re in yet — withdraw the invite instead' using errcode = '22023';
  end if;

  insert into public.crew_removal_votes (crew_id, target_id, voter_id)
  values (p_crew, p_target, v_uid)
  on conflict do nothing;

  select count(*) into v_eligible from public.crew_members m
   where m.crew_id = p_crew and m.status = 'confirmed' and m.user_id <> p_target;
  select count(*) into v_votes from public.crew_removal_votes v
    join public.crew_members m on m.crew_id = v.crew_id and m.user_id = v.voter_id and m.status = 'confirmed'
   where v.crew_id = p_crew and v.target_id = p_target;
  v_needed := v_eligible / 2 + 1;

  if v_votes >= v_needed then
    -- The member row goes; the stale-vote trigger below clears their votes, both ways.
    delete from public.crew_members where crew_id = p_crew and user_id = p_target;
    return jsonb_build_object('removed', true, 'votes', v_votes, 'needed', v_needed);
  end if;
  return jsonb_build_object('removed', false, 'votes', v_votes, 'needed', v_needed);
end;
$function$;

-- crews_open_note_floor() · may call: service_role
CREATE OR REPLACE FUNCTION public.crews_open_note_floor()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
begin
  if new.open_note is not null
     and (tg_op = 'INSERT' or new.open_note is distinct from old.open_note)
     and screening_match(new.open_note) is not null then
    raise exception 'that note can''t be posted — please reword it';
  end if;
  return new;
end
$function$;

-- data_request_queue(p_status text) · may call: authenticated, service_role
CREATE OR REPLACE FUNCTION public.data_request_queue(p_status text DEFAULT 'open'::text)
 RETURNS TABLE(id uuid, created_at timestamp with time zone, status text, kind text, note text, reply_to text, requester_name text)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
begin
  if not is_admin(auth.uid()) then
    raise exception 'admin only' using errcode = '42501';
  end if;
  return query
    select r.id, r.created_at, r.status, r.kind, r.note, u.email::text, p.name
      from data_requests r
      left join auth.users u on u.id = r.user_id
      left join profiles p on p.id = r.user_id
     where p_status is null or r.status = p_status
     order by r.created_at asc
     limit 200;
end;
$function$;

-- decide_appeal(p_appeal uuid, p_decision text, p_note text) · may call: authenticated, service_role
CREATE OR REPLACE FUNCTION public.decide_appeal(p_appeal uuid, p_decision text, p_note text DEFAULT NULL::text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  uid uuid := auth.uid();
  a   moderation_appeals%rowtype;
begin
  if not is_admin(uid) then raise exception 'only ClimbMatch Safety decides appeals' using errcode = '42501'; end if;
  if p_decision not in ('upheld', 'reversed') then raise exception 'unknown decision: %', p_decision; end if;
  select * into a from moderation_appeals where id = p_appeal and status = 'open' for update;
  if not found then raise exception 'that appeal is not open' using errcode = 'P0002'; end if;
  if p_decision = 'reversed' then
    if a.target_kind = 'account' then
      perform set_account_standing(a.appellant, 'active', null, 'Appeal granted', false, null);
    elsif a.target_kind = 'contributing' then
      perform set_contribution_standing(a.appellant, 'ok', 0, null, 'Appeal granted');
    else
      perform moderate_content(a.target_kind, a.target_id, 'restore', null, 'Appeal granted');
    end if;
  end if;
  update moderation_appeals
     set status = p_decision, decided_by = uid, decided_at = now(), decision_note = nullif(btrim(coalesce(p_note, '')), '')
   where id = p_appeal;
end;
$function$;

-- decline_group_request(gid uuid, who uuid, message text) · may call: authenticated, service_role
CREATE OR REPLACE FUNCTION public.decline_group_request(gid uuid, who uuid, message text DEFAULT NULL::text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare msg text := nullif(btrim(coalesce(message, '')), '');
begin
  if auth.uid() is not null and not public.is_active_user(auth.uid()) then
    raise exception 'This account cannot post right now.' using errcode = '42501';
  end if;
  if not is_group_manager(gid) then
    raise exception 'Only the group’s organizer or a moderator can decline a request' using errcode = '42501';
  end if;
  if msg is not null and length(msg) > 500 then
    raise exception 'Keep the message to 500 characters' using errcode = '22001';
  end if;
  delete from group_members m where m.group_id = gid and m.user_id = who and m.status = 'pending';
  if not found then
    raise exception 'That request is no longer waiting — it may have been withdrawn or answered' using errcode = 'P0002';
  end if;
  if msg is not null then
    insert into group_join_declines (group_id, user_id, message, declined_by)
      values (gid, who, msg, auth.uid())
      on conflict (group_id, user_id) do update set message = excluded.message, declined_by = excluded.declined_by, declined_at = now();
  end if;
end $function$;

-- discover_group_facets() · may call: authenticated, service_role
CREATE OR REPLACE FUNCTION public.discover_group_facets()
 RETURNS TABLE(kind text, key text, n integer)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  with cand as (
    select g.region, g.disciplines
    from public.groups g
    where auth.uid() is not null
      and g.visibility = 'public' and g.moderation = 'visible'
      and not exists (select 1 from public.group_members m
                      where m.group_id = g.id and m.user_id = auth.uid() and m.status = 'active')
  )
  select 'region'::text, coalesce(c.region, 'Other'), count(*)::integer from cand c group by 2
  union all
  select 'discipline'::text, d.d, count(*)::integer from cand c, unnest(c.disciplines) as d(d) group by 2
  union all
  select 'total'::text, ''::text, count(*)::integer from cand c;
$function$;

-- discover_groups(q text, p_region text, near_lat double precision, near_lng double precision, near_mi double precision, p_sort text, my_discs text[], home_region text, climb_regions text[], p_limit integer, p_offset integer) · may call: authenticated, service_role
CREATE OR REPLACE FUNCTION public.discover_groups(q text DEFAULT ''::text, p_region text DEFAULT NULL::text, near_lat double precision DEFAULT NULL::double precision, near_lng double precision DEFAULT NULL::double precision, near_mi double precision DEFAULT NULL::double precision, p_sort text DEFAULT 'match'::text, my_discs text[] DEFAULT '{}'::text[], home_region text DEFAULT NULL::text, climb_regions text[] DEFAULT '{}'::text[], p_limit integer DEFAULT 20, p_offset integer DEFAULT 0)
 RETURNS TABLE(id uuid, name text, blurb text, location text, region text, area_id text, area_name text, lat double precision, lng double precision, disciplines text[], accent text, avatar_url text, cover_url text, policy text, event_policy text, visibility text, join_questions jsonb, rules jsonb, invite_policy text, created_by uuid, created_at timestamp with time zone, member_count integer, my_status text, dist_mi double precision, total_count bigint)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  with me as (select auth.uid() as uid),
  pats as (
    select array(select '%' || w || '%' from unnest(string_to_array(public.search_clean(coalesce(q, '')), ' ')) w where w <> '') as p
  ),
  cand as (
    select g.id, g.region, g.disciplines, g.created_at,
      case when near_lat is not null and near_lng is not null and g.lat is not null and g.lng is not null then
        3958.8 * 2 * asin(least(1, sqrt(
          power(sin(radians(g.lat - near_lat) / 2), 2) +
          cos(radians(near_lat)) * cos(radians(g.lat)) * power(sin(radians(g.lng - near_lng) / 2), 2))))
      end as dist
    from public.groups g, me, pats
    where me.uid is not null
      and g.visibility = 'public' and g.moderation = 'visible'
      and not exists (select 1 from public.group_members m
                      where m.group_id = g.id and m.user_id = me.uid and m.status = 'active')
      and g.search_text like all (pats.p)
      and (coalesce(p_region, '') = ''
           or (p_region = 'Other' and g.region is null)
           or g.region = p_region)
  ),
  keyed as (
    select c.id, c.dist, c.created_at,
      -- Each sort's number is worked out only when that sort is asked for.
      case when p_sort = 'members' then
        (select count(*) from public.group_members m where m.group_id = c.id and m.status = 'active') end as k_members,
      case when p_sort = 'active' then
        (select max(p.created_at) from public.group_posts p where p.group_id = c.id and p.moderation = 'visible') end as k_active,
      case when p_sort = 'match' and near_lat is null then
        (case when c.disciplines && coalesce(my_discs, '{}') then 0 else 1 end) end as k_fit,
      case when p_sort = 'match' and near_lat is null then
        (case when c.region is null then 3 when c.region = home_region then 0
              when c.region = any (coalesce(climb_regions, '{}')) then 1 else 2 end) end as k_region,
      case when p_sort = 'match' and near_lat is not null then c.dist end as k_dist
    from cand c
    where near_lat is null or near_lng is null or (c.dist is not null and c.dist <= coalesce(near_mi, 100))
  ),
  ranked as (
    select k.id, k.dist, count(*) over () as total,
      row_number() over (order by k.k_dist asc nulls last, k.k_members desc nulls last, k.k_active desc nulls last,
                                  k.k_fit asc nulls last, k.k_region asc nulls last, k.created_at desc, k.id) as rn
    from keyed k
  )
  select g.id, g.name, g.blurb, g.location, g.region, g.area_id, a.name,
    g.lat, g.lng, g.disciplines, g.accent, g.avatar_url, g.cover_url, g.policy, g.event_policy, g.visibility,
    g.join_questions, g.rules, g.invite_policy, g.created_by, g.created_at,
    (select count(*)::integer from public.group_members m where m.group_id = g.id and m.status = 'active'),
    (select m.status from public.group_members m where m.group_id = g.id and m.user_id = auth.uid()),
    r.dist, r.total
  from ranked r
  join public.groups g on g.id = r.id
  left join public.areas a on a.id = g.area_id
  where r.rn > greatest(coalesce(p_offset, 0), 0)
    and r.rn <= greatest(coalesce(p_offset, 0), 0) + least(greatest(coalesce(p_limit, 20), 1), 50)
  order by r.rn;
$function$;

-- end_connection_on_block() · may call: anon, authenticated, public, service_role
CREATE OR REPLACE FUNCTION public.end_connection_on_block()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
begin
  delete from connections
   where least(requester, addressee) = least(new.blocker, new.blocked)
     and greatest(requester, addressee) = greatest(new.blocker, new.blocked);
  return new;
end;
$function$;

-- extra_facts_ok(x jsonb) · may call: anon, authenticated, public, service_role
CREATE OR REPLACE FUNCTION public.extra_facts_ok(x jsonb)
 RETURNS boolean
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select x is null or (
    jsonb_typeof(x) = 'array' and jsonb_array_length(x) between 1 and 20
    and not exists (
      select 1 from jsonb_array_elements(x) e
       where jsonb_typeof(e) <> 'object'
          or jsonb_typeof(e->'label') is distinct from 'string' or char_length(e->>'label') not between 1 and 60
          or jsonb_typeof(e->'value') is distinct from 'string' or char_length(e->>'value') not between 1 and 300))
$function$;

-- file_accessibility_report(p_problem text, p_screen text, p_assistive text, p_email text) · may call: anon, authenticated, service_role
CREATE OR REPLACE FUNCTION public.file_accessibility_report(p_problem text, p_screen text DEFAULT NULL::text, p_assistive text DEFAULT NULL::text, p_email text DEFAULT NULL::text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  v_uid uuid := auth.uid();
  v_email text := nullif(lower(btrim(coalesce(p_email, ''))), '');
  v_id uuid;
begin
  if v_uid is null and v_email is null then
    raise exception 'An email address is needed so we can reply.' using errcode = 'P0001';
  end if;
  if v_uid is not null and (select count(*) from accessibility_reports where user_id = v_uid and created_at > now() - interval '1 day') >= 5 then
    raise exception 'You have sent 5 reports today. Please try again tomorrow.' using errcode = 'P0001';
  end if;
  if v_uid is null then
    if (select count(*) from accessibility_reports where user_id is null and lower(contact_email) = v_email and created_at > now() - interval '1 day') >= 5 then
      raise exception 'This address has sent 5 reports today. Please try again tomorrow.' using errcode = 'P0001';
    end if;
    if (select count(*) from accessibility_reports where user_id is null and created_at > now() - interval '1 hour') >= 40 then
      raise exception 'Too many reports right now. Please try again in an hour.' using errcode = 'P0001';
    end if;
  end if;
  insert into accessibility_reports (user_id, contact_email, screen, problem, assistive, status)
  values (v_uid, v_email, nullif(btrim(coalesce(p_screen, '')), ''), btrim(coalesce(p_problem, '')),
          nullif(btrim(coalesce(p_assistive, '')), ''), 'open')
  returning id into v_id;
  return v_id;
end;
$function$;

-- file_app_error(p_kind text, p_message text, p_stack text, p_component_stack text, p_path text, p_build text, p_user_agent text, p_screen text, p_op text) · may call: anon, authenticated, service_role
CREATE OR REPLACE FUNCTION public.file_app_error(p_kind text, p_message text, p_stack text DEFAULT NULL::text, p_component_stack text DEFAULT NULL::text, p_path text DEFAULT NULL::text, p_build text DEFAULT NULL::text, p_user_agent text DEFAULT NULL::text, p_screen text DEFAULT NULL::text, p_op text DEFAULT NULL::text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  v_uid uuid := auth.uid();
  v_msg text := left(nullif(btrim(coalesce(p_message, '')), ''), 1000);
  v_path text := left(nullif(btrim(coalesce(p_path, '')), ''), 300);
  v_screen text := left(nullif(btrim(coalesce(p_screen, '')), ''), 40);
  v_op text := left(nullif(btrim(coalesce(p_op, '')), ''), 120);
begin
  if p_kind not in ('render', 'error', 'rejection', 'read', 'save') or v_msg is null then
    return; -- a malformed report is dropped, never raised: the caller is already handling an error
  end if;
  -- A screen and an op are the app's own short names (a tab id, a read's key, one verb). Anything else is
  -- dropped, not stored: these two are read by the agent team, and a sentence has no business in them.
  if v_screen is not null and v_screen !~ '^[a-z][a-z0-9:_-]*$' then v_screen := null; end if;
  if v_op is not null and v_op !~ '^[A-Za-z0-9][A-Za-z0-9:_.-]*$' then v_op := null; end if;
  -- Same error, same screen, same climber (or any guest), inside 10 minutes: already recorded.
  if exists (select 1 from app_errors
             where md5(message) = md5(v_msg) and message = v_msg
               and path is not distinct from v_path
               and screen is not distinct from v_screen
               and user_id is not distinct from v_uid
               and created_at > now() - interval '10 minutes') then
    return;
  end if;
  if v_uid is not null then
    if (select count(*) from app_errors where user_id = v_uid and created_at > now() - interval '1 hour') >= 30 then
      return;
    end if;
  elsif (select count(*) from app_errors where user_id is null and created_at > now() - interval '1 hour') >= 300 then
    return;
  end if;

  insert into app_errors (user_id, kind, message, stack, component_stack, path, build, user_agent, screen, op)
  values (v_uid, p_kind, v_msg, left(p_stack, 4000), left(p_component_stack, 4000), v_path,
          left(p_build, 80), left(p_user_agent, 300), v_screen, v_op);

  delete from app_errors where created_at < now() - interval '90 days';
end;
$function$;

-- file_app_feedback(p_kind text, p_message text, p_stars integer, p_email text, p_platform text, p_version text) · may call: anon, authenticated, service_role
CREATE OR REPLACE FUNCTION public.file_app_feedback(p_kind text, p_message text DEFAULT NULL::text, p_stars integer DEFAULT NULL::integer, p_email text DEFAULT NULL::text, p_platform text DEFAULT NULL::text, p_version text DEFAULT NULL::text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  v_uid uuid := auth.uid();
  v_email text := nullif(lower(btrim(coalesce(p_email, ''))), '');
  v_msg text := nullif(btrim(coalesce(p_message, '')), '');
  v_id uuid;
begin
  if p_kind not in ('bug','idea','other','rating') then
    raise exception 'Unknown kind of feedback.' using errcode = 'P0001';
  end if;
  if p_kind = 'rating' and (p_stars is null or p_stars not between 1 and 5) then
    raise exception 'Pick from 1 to 5 stars.' using errcode = 'P0001';
  end if;
  if p_kind <> 'rating' and v_msg is null then
    raise exception 'Write something first.' using errcode = 'P0001';
  end if;
  if v_uid is not null and (select count(*) from app_feedback where user_id = v_uid and created_at > now() - interval '1 day') >= 10 then
    raise exception 'You have sent 10 today. Please try again tomorrow.' using errcode = 'P0001';
  end if;
  if v_uid is null then
    if v_email is not null and (select count(*) from app_feedback where user_id is null and lower(contact_email) = v_email and created_at > now() - interval '1 day') >= 10 then
      raise exception 'This address has sent 10 today. Please try again tomorrow.' using errcode = 'P0001';
    end if;
    if (select count(*) from app_feedback where user_id is null and created_at > now() - interval '1 hour') >= 60 then
      raise exception 'Too many messages right now. Please try again in an hour.' using errcode = 'P0001';
    end if;
  end if;
  insert into app_feedback (user_id, kind, stars, message, contact_email, platform, app_version, status)
  values (v_uid, p_kind, case when p_kind = 'rating' then p_stars end, v_msg, v_email,
          nullif(left(btrim(coalesce(p_platform, '')), 40), ''), nullif(left(btrim(coalesce(p_version, '')), 40), ''),
          case when p_kind = 'rating' and v_msg is null then 'done' else 'open' end)
  returning id into v_id;
  return v_id;
end;
$function$;

-- file_appeal(p_kind text, p_id text, p_message text) · may call: authenticated, service_role
CREATE OR REPLACE FUNCTION public.file_appeal(p_kind text, p_id text, p_message text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  uid  uuid := auth.uid();
  ok   boolean := false;
  v_id uuid;
begin
  if uid is null then raise exception 'sign in to appeal' using errcode = '42501'; end if;
  if p_message is null or length(btrim(p_message)) = 0 then raise exception 'say why it should be looked at again'; end if;
  if p_kind = 'account' then
    ok := not is_active_user(uid);
    p_id := uid::text;
  elsif p_kind = 'contributing' then
    ok := not can_contribute_fields(uid) or not can_flag(uid);
    p_id := uid::text;
  elsif p_kind = 'message'      then ok := exists (select 1 from messages       where id::text = p_id and sender_id  = uid and moderation <> 'visible');
  elsif p_kind = 'crew_message' then ok := exists (select 1 from crews_messages where id::text = p_id and user_id    = uid and moderation <> 'visible');
  elsif p_kind = 'group_post'   then ok := exists (select 1 from group_posts    where id::text = p_id and author     = uid and moderation <> 'visible');
  elsif p_kind = 'group_event'  then ok := exists (select 1 from group_events   where id::text = p_id and host       = uid and moderation <> 'visible');
  elsif p_kind = 'comment'      then ok := exists (select 1 from comments       where id::text = p_id and user_id    = uid and moderation <> 'visible');
  elsif p_kind = 'trip_report'  then ok := exists (select 1 from climb_logs     where id::text = p_id and user_id    = uid and moderation <> 'visible');
  elsif p_kind = 'group'        then ok := exists (select 1 from groups         where id::text = p_id and created_by = uid and moderation <> 'visible');
  elsif p_kind = 'topo'         then ok := exists (select 1 from topos          where id::text = p_id and created_by = uid and moderation <> 'visible');
  elsif p_kind = 'topo_line'    then ok := exists (select 1 from topo_lines     where id::text = p_id and created_by = uid and moderation <> 'visible');
  elsif p_kind = 'list'         then ok := exists (select 1 from user_lists     where id::text = p_id and user_id    = uid and moderation <> 'visible');
  elsif p_kind = 'vouch'        then ok := exists (select 1 from vouches        where id::text = p_id and from_id    = uid and moderation <> 'visible');
  end if;
  if not ok then raise exception 'there is nothing of yours to appeal there' using errcode = 'P0002'; end if;
  insert into moderation_appeals (appellant, target_kind, target_id, message)
  values (uid, p_kind, p_id, left(btrim(p_message), 2000))
  on conflict (appellant, target_kind, target_id) where status = 'open'
  do update set message = excluded.message, created_at = now()
  returning id into v_id;
  return v_id;
end;
$function$;

-- file_route_flag(p_route_id text, p_field text, p_note text, p_section text, p_fields text[]) · may call: authenticated, service_role
CREATE OR REPLACE FUNCTION public.file_route_flag(p_route_id text, p_field text, p_note text, p_section text DEFAULT NULL::text, p_fields text[] DEFAULT NULL::text[])
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  uid uuid := auth.uid();
  v_id uuid;
  v_note text := nullif(btrim(coalesce(p_note, '')), '');
  v_section text := left(nullif(btrim(coalesce(p_section, '')), ''), 80);
  v_fields text[];
begin
  if uid is null then raise exception 'sign in to flag route information' using errcode = '42501'; end if;
  if not is_active_user(uid) or not can_flag(uid) then raise exception 'Your account cannot flag route information right now.' using errcode = '42501'; end if;
  if v_note is null or char_length(v_note) < 5 then raise exception 'Say what looks wrong (at least 5 characters).'; end if;  -- 0530
  if not exists (select 1 from routes where id = p_route_id) then raise exception 'no route with id %', p_route_id; end if;
  if p_field is not null and not exists (select 1 from contribution_fields where form_key = p_field) then
    raise exception 'unknown field: %', p_field;
  end if;
  -- 0704: a section flag names its section and carries the details the section shows. Only known details are kept.
  if v_section is not null then
    select array_agg(form_key order by form_key) into v_fields from contribution_fields where form_key = any(p_fields);
  end if;
  if not is_admin(uid) and (select count(*) from route_flags where reporter = uid and created_at > now() - interval '24 hours') >= 5 then
    raise exception 'You’ve flagged a lot today — try again tomorrow.';
  end if;
  insert into route_flags (route_id, field, note, reporter, section, fields)
  values (p_route_id, p_field, left(v_note, 1000), uid, v_section, v_fields)
  on conflict (reporter, route_id, coalesce(field, ''), coalesce(section, '')) where status = 'open'
  do update set note = excluded.note, fields = excluded.fields, created_at = now()
  returning id into v_id;
  return v_id;
end;
$function$;

-- file_worklist_item(p_audit text, p_item_key text, p_route_id text, p_title text, p_detail text, p_status text, p_note text) · may call: authenticated, service_role
CREATE OR REPLACE FUNCTION public.file_worklist_item(p_audit text, p_item_key text, p_route_id text, p_title text, p_detail text DEFAULT NULL::text, p_status text DEFAULT 'open'::text, p_note text DEFAULT NULL::text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare uid uuid := auth.uid(); rid uuid;
begin
  if not is_admin(uid) then raise exception 'only an admin can file a worklist item' using errcode = '42501'; end if;
  if p_status not in ('open', 'done', 'ignored') then raise exception 'unknown status: %', p_status; end if;
  if nullif(btrim(coalesce(p_audit, '')), '') is null or nullif(btrim(coalesce(p_item_key, '')), '') is null then
    raise exception 'a worklist item needs an audit and a key';
  end if;
  if p_route_id is null or not exists (select 1 from routes r where r.id = p_route_id) then
    raise exception 'no climb with id %', p_route_id;
  end if;
  insert into review_worklist (audit, item_key, route_id, title, detail, status, note, resolved_by, resolved_at)
  values (left(btrim(p_audit), 80), left(btrim(p_item_key), 400), p_route_id, left(btrim(p_title), 300),
          left(nullif(btrim(coalesce(p_detail, '')), ''), 4000), p_status,
          left(nullif(btrim(coalesce(p_note, '')), ''), 1000),
          case when p_status = 'open' then null else uid end,
          case when p_status = 'open' then null else now() end)
  on conflict (audit, item_key) do update
     set status = excluded.status, note = excluded.note, title = excluded.title, detail = excluded.detail,
         last_seen = now(), resolved_by = excluded.resolved_by, resolved_at = excluded.resolved_at
  returning id into rid;
  return rid;
end; $function$;

-- get_trip_reports_for_consensus(p_route_id text) · may call: anon, authenticated, public, service_role
CREATE OR REPLACE FUNCTION public.get_trip_reports_for_consensus(p_route_id text)
 RETURNS TABLE(id uuid, user_id uuid, stars integer, cond_tags text[], date_climbed date, discipline text, created_at timestamp with time zone)
 LANGUAGE plpgsql
 STABLE
 SET search_path TO 'public'
AS $function$
begin
  return query
  select cl.id, cl.user_id, cl.stars, cl.cond_tags,
         cl.date_climbed, cl.discipline, cl.created_at
  from climb_logs cl
  where cl.route_id = p_route_id
    and cl.trip_report_visibility in ('public', 'crew', 'friends')
    and cl.date_climbed >= (now()::date - interval '180 days')
  order by cl.created_at desc;
end;
$function$;

-- gps_submission_queue() · may call: authenticated, service_role
CREATE OR REPLACE FUNCTION public.gps_submission_queue()
 RETURNS TABLE(id uuid, submitted_at timestamp with time zone, route_id text, route_name text, discipline text, area_id text, area_name text, area_type text, crag_lat double precision, crag_lng double precision, parking_lat double precision, parking_lng double precision, gpx_data jsonb, points integer, device_type text, climber_name text, climb_date date, notes text, quality_score integer, issues jsonb, area_has_walkin boolean, route_has_gpx boolean)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
begin
  if not is_admin(auth.uid()) then
    raise exception 'admin only' using errcode = '42501';
  end if;
  return query
    select s.id, s.submitted_at, s.route_id, r.name, r.discipline,
           r.area_id, a.name, a.area_type, coalesce(r.lat, a.lat), coalesce(r.lng, a.lng),
           a.parking_lat, a.parking_lng,
           s.gpx_data, jsonb_array_length(s.gpx_data), s.device_type, s.climber_name, s.climb_date, s.notes,
           s.quality_score, s.issues, (a.walkin_gpx is not null), (r.gpx is not null and jsonb_typeof(r.gpx) = 'array' and jsonb_array_length(r.gpx) > 0)
      from gps_submissions s
      join routes r on r.id = s.route_id
      left join areas a on a.id = r.area_id
     where s.status = 'pending'
     order by s.submitted_at asc
     limit 100;
end;
$function$;

-- grade_in(searched boolean, v numeric, lo numeric, hi numeric) · may call: anon, authenticated, public, service_role
CREATE OR REPLACE FUNCTION public.grade_in(searched boolean, v numeric, lo numeric, hi numeric)
 RETURNS boolean
 LANGUAGE sql
 IMMUTABLE PARALLEL SAFE
AS $function$
  select not searched or (v is null and lo is null) or (v is not null and (lo is null or v >= lo) and (hi is null or v <= hi))
$function$;

-- grade_ranges_bound(g jsonb, i integer) · may call: anon, authenticated, public, service_role
CREATE OR REPLACE FUNCTION public.grade_ranges_bound(g jsonb, i integer)
 RETURNS numeric[]
 LANGUAGE sql
 IMMUTABLE PARALLEL SAFE
AS $function$
  select case when g is null or jsonb_typeof(g) <> 'object' then null else array[
    (g->'yds'->>i)::numeric, (g->'class'->>i)::numeric, (g->'v'->>i)::numeric, (g->'wi'->>i)::numeric,
    (g->'m'->>i)::numeric, (g->'aid'->>i)::numeric, (g->'snow'->>i)::numeric, (g->'nccs'->>i)::numeric] end
$function$;

-- grade_ranges_on(g jsonb) · may call: anon, authenticated, public, service_role
CREATE OR REPLACE FUNCTION public.grade_ranges_on(g jsonb)
 RETURNS boolean[]
 LANGUAGE sql
 IMMUTABLE PARALLEL SAFE
AS $function$
  select case when g is null or jsonb_typeof(g) <> 'object'
      or not (g ?| array['yds', 'class', 'v', 'wi', 'm', 'aid', 'snow', 'nccs']) then null
    else array[g ? 'yds', g ? 'class', g ? 'v', g ? 'wi', g ? 'm', g ? 'aid', g ? 'snow', g ? 'nccs'] end
$function$;

-- group_event_cancelled_notice() · may call: service_role
CREATE OR REPLACE FUNCTION public.group_event_cancelled_notice()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  me     uuid := auth.uid();
  v_name text;
  n_dates int;
  r      record;
begin
  if me is null or old.moderation <> 'visible' or old.event_date < (now() at time zone 'utc')::date - 1 then return old; end if;
  select g.name into v_name from groups g where g.id = old.group_id;
  if v_name is null then return old; end if;
  for r in select x.uid from (
             select v.user_id as uid from group_event_rsvps v where v.event_id = old.id
             union select old.host) x
            where x.uid is not null and x.uid <> me
  loop
    -- Another date of the same series, cancelled in this same transaction: the notice already written is replaced by
    -- one that counts it. Replaced, not updated: guard_notice_update() lets nothing but read_at change on a notice.
    n_dates := null;
    delete from user_notices n
     where old.series_id is not null and n.user_id = r.uid and n.kind = 'group_event_cancelled'
       and n.created_at = now() and n.link ->> 'series' = old.series_id::text
    returning coalesce((n.link ->> 'dates')::int, 1) + 1 into n_dates;
    perform _notify(r.uid, 'group_event_cancelled', 'Cancelled: ' || old.title,
                    case when r.uid = old.host then 'An organizer of ' || v_name || ' cancelled your event.'
                         else 'This event in ' || v_name || ' is no longer happening.' end,
                    jsonb_build_object('group', old.group_id)
                    || case when n_dates is null then jsonb_build_object('date', old.event_date) else jsonb_build_object('dates', n_dates) end
                    || case when old.series_id is null then '{}'::jsonb else jsonb_build_object('series', old.series_id) end);
  end loop;
  return old;
exception when others then  -- telling them must never refuse the cancellation itself
  raise warning 'group_event_cancelled_notice: %', sqlerrm;
  return old;
end $function$;

-- group_event_cap_raised() · may call: service_role
CREATE OR REPLACE FUNCTION public.group_event_cap_raised()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
begin
  if coalesce(new.capacity, 0) = 0 or new.capacity > coalesce(old.capacity, 0) then
    perform group_event_fill_from_waitlist(new.id);
  end if;
  return null;
end $function$;

-- group_event_fill_from_waitlist(eid uuid) · may call: service_role
CREATE OR REPLACE FUNCTION public.group_event_fill_from_waitlist(eid uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare cap int; n int;
begin
  select capacity into cap from group_events where id = eid for update;
  if cap is null then return; end if;
  if cap > 0 then
    select count(*) into n from group_event_rsvps where event_id = eid and status = 'going';
    if n >= cap then return; end if;
  end if;
  update group_event_rsvps r set status = 'going', promoted_at = now()
   where r.event_id = eid and r.status = 'waitlist'
     and (r.event_id, r.user_id) in (
       select w.event_id, w.user_id from group_event_rsvps w
        where w.event_id = eid and w.status = 'waitlist'
        order by w.created_at, w.user_id
        limit case when cap > 0 then cap - n else 2147483647 end);
end $function$;

-- group_event_spot_opened() · may call: service_role
CREATE OR REPLACE FUNCTION public.group_event_spot_opened()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
begin
  if old.status = 'going' then perform group_event_fill_from_waitlist(old.event_id); end if;
  return null;
end $function$;

-- group_has_rules(gid uuid) · may call: authenticated, service_role
CREATE OR REPLACE FUNCTION public.group_has_rules(gid uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select coalesce((select jsonb_array_length(rules) > 0 from groups where id = gid), false);
$function$;

-- group_invite_policy(gid uuid) · may call: authenticated, service_role
CREATE OR REPLACE FUNCTION public.group_invite_policy(gid uuid)
 RETURNS text
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select invite_policy from groups where id = gid;
$function$;

-- group_join_questions_valid(q jsonb) · may call: anon, authenticated, public, service_role
CREATE OR REPLACE FUNCTION public.group_join_questions_valid(q jsonb)
 RETURNS boolean
 LANGUAGE plpgsql
 IMMUTABLE
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare e jsonb; o jsonb;
begin
  if q is null or jsonb_typeof(q) <> 'array' or jsonb_array_length(q) > 5 then return false; end if;
  for e in select value from jsonb_array_elements(q) loop
    if coalesce(jsonb_typeof(e), '') <> 'object' then return false; end if;
    if coalesce(jsonb_typeof(e -> 'prompt'), '') <> 'string' then return false; end if;
    if coalesce(length(btrim(e ->> 'prompt')), 0) not between 1 and 200 then return false; end if;
    if coalesce(e ->> 'type', '') not in ('text', 'choice') then return false; end if;
    if e ? 'required' and coalesce(jsonb_typeof(e -> 'required'), '') <> 'boolean' then return false; end if;
    if e ->> 'type' = 'choice' then
      if coalesce(jsonb_typeof(e -> 'options'), '') <> 'array' then return false; end if;
      if jsonb_array_length(e -> 'options') not between 2 and 8 then return false; end if;
      for o in select value from jsonb_array_elements(e -> 'options') loop
        if coalesce(jsonb_typeof(o), '') <> 'string' then return false; end if;
        if coalesce(length(btrim(o #>> '{}')), 0) not between 1 and 80 then return false; end if;
      end loop;
    end if;
  end loop;
  return true;
end $function$;

-- group_links_valid(r jsonb) · may call: anon, authenticated, public, service_role
CREATE OR REPLACE FUNCTION public.group_links_valid(r jsonb)
 RETURNS boolean
 LANGUAGE plpgsql
 IMMUTABLE
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare e jsonb;
begin
  if r is null or jsonb_typeof(r) <> 'array' or jsonb_array_length(r) > 4 then return false; end if;
  for e in select value from jsonb_array_elements(r) loop
    if coalesce(jsonb_typeof(e), '') <> 'object' then return false; end if;
    if coalesce(jsonb_typeof(e -> 'label'), '') <> 'string' or coalesce(jsonb_typeof(e -> 'url'), '') <> 'string' then return false; end if;
    if coalesce(length(btrim(e ->> 'label')), 0) not between 1 and 40 then return false; end if;
    if coalesce(length(e ->> 'url'), 0) > 300 or (e ->> 'url') !~ '^https://[^[:space:]<>"]+\.[^[:space:]<>"]+$' then return false; end if;
  end loop;
  return true;
end $function$;

-- group_member_counts(gids uuid[]) · may call: authenticated, service_role
CREATE OR REPLACE FUNCTION public.group_member_counts(gids uuid[])
 RETURNS TABLE(group_id uuid, member_count integer)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select g.id, (select count(*)::int from group_members m where m.group_id = g.id and m.status = 'active')
  from groups g
  where g.id = any(gids) and (g.visibility = 'public' or is_group_member(g.id));
$function$;

-- group_member_left_drop_rsvps() · may call: service_role
CREATE OR REPLACE FUNCTION public.group_member_left_drop_rsvps()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
begin
  if old.status = 'active' then
    delete from group_event_rsvps r
     using group_events e
     where e.id = r.event_id
       and e.group_id = old.group_id
       and r.user_id = old.user_id
       and e.event_date >= (now() at time zone 'utc')::date - 1
       and not exists (select 1 from group_event_invites i where i.event_id = r.event_id and i.invitee = r.user_id);
  end if;
  return null;
end $function$;

-- group_members_lock_identity() · may call: anon, authenticated, public, service_role
CREATE OR REPLACE FUNCTION public.group_members_lock_identity()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_temp'
AS $function$
begin
  if current_user in ('authenticated', 'anon')
     and (new.group_id is distinct from old.group_id
          or new.user_id is distinct from old.user_id
          or new.invited_by is distinct from old.invited_by) then
    raise exception 'that part of a group membership cannot be changed' using errcode = '42501';
  end if;
  return new;
end $function$;

-- group_request_approved_notice() · may call: service_role
CREATE OR REPLACE FUNCTION public.group_request_approved_notice()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare v_name text;
begin
  select g.name into v_name from groups g where g.id = new.group_id;
  if v_name is null or auth.uid() is not distinct from new.user_id then return null; end if;
  perform _notify(new.user_id, 'group_approved', 'You’re in ' || v_name, 'Your request to join was approved.',
                  jsonb_build_object('group', new.group_id));
  return null;
exception when others then  -- telling them must never refuse the approval itself
  raise warning 'group_request_approved_notice: %', sqlerrm;
  return null;
end $function$;

-- group_rules_valid(r jsonb) · may call: anon, authenticated, public, service_role
CREATE OR REPLACE FUNCTION public.group_rules_valid(r jsonb)
 RETURNS boolean
 LANGUAGE plpgsql
 IMMUTABLE
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare e jsonb;
begin
  if r is null or jsonb_typeof(r) <> 'array' or jsonb_array_length(r) > 10 then return false; end if;
  for e in select value from jsonb_array_elements(r) loop
    if coalesce(jsonb_typeof(e), '') <> 'object' then return false; end if;
    if coalesce(jsonb_typeof(e -> 'title'), '') <> 'string' then return false; end if;
    if coalesce(length(btrim(e ->> 'title')), 0) not between 1 and 100 then return false; end if;
    if e ? 'details' and coalesce(jsonb_typeof(e -> 'details'), '') <> 'string' then return false; end if;
    if coalesce(length(e ->> 'details'), 0) > 600 then return false; end if;
  end loop;
  return true;
end $function$;

-- group_search_text(g_name text, g_disciplines text[], g_location text, g_blurb text, g_area_place text, g_area_region text) · may call: anon, authenticated, public, service_role
CREATE OR REPLACE FUNCTION public.group_search_text(g_name text, g_disciplines text[], g_location text, g_blurb text, g_area_place text, g_area_region text)
 RETURNS text
 LANGUAGE sql
 IMMUTABLE PARALLEL SAFE
 SET search_path TO 'public', 'pg_temp'
AS $function$
  with reg as (select coalesce(g_area_region, public.region_of_place(g_location)) as name)
  select public.search_norm(
    coalesce(g_name, '') || ' ' || coalesce(array_to_string(g_disciplines, ' '), '') || ' ' ||
    coalesce(g_location, '') || ' ' || coalesce(g_area_place, '') || ' ' || coalesce(reg.name, '') || ' ' ||
    coalesce((select r.abbr from public.place_regions() r where r.name = reg.name), '') || ' ' ||
    coalesce(g_blurb, ''))
  from reg
$function$;

-- group_user_banned(gid uuid, who uuid) · may call: authenticated, service_role
CREATE OR REPLACE FUNCTION public.group_user_banned(gid uuid, who uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select case when who is not distinct from auth.uid() or is_group_manager(gid) or (auth.role() = 'service_role' or is_admin(auth.uid()))
              then private.group_user_banned(gid, who) end;
$function$;

-- groups_place_from_area() · may call: anon, authenticated, public, service_role
CREATE OR REPLACE FUNCTION public.groups_place_from_area()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_temp'
AS $function$
begin
  if new.area_id is null then
    new.lat := null; new.lng := null; new.area_region := null; new.area_place := null;
  elsif tg_op = 'INSERT' or new.area_id is distinct from old.area_id
        or new.lat is distinct from old.lat or new.lng is distinct from old.lng
        or new.area_region is distinct from old.area_region or new.area_place is distinct from old.area_place then
    select p.lat, p.lng into new.lat, new.lng from public.area_point(new.area_id) p;
    new.area_region := public.area_state(new.area_id);
    select a.name into new.area_place from public.areas a where a.id = new.area_id;
  end if;
  return new;
end;
$function$;

-- guard_area_warning() · may call: service_role
CREATE OR REPLACE FUNCTION public.guard_area_warning()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  uid uuid := auth.uid();
  n   int;
  s   date;
begin
  if new.kind is distinct from 'area_warning' then return new; end if;
  if uid is null or is_admin(uid) then return new; end if;     -- the service key and the owner
  if not coalesce(can_contribute_fields(uid), false) then
    raise exception 'Raising warnings is paused on your account. You can appeal from the edit sheet.';
  end if;
  s := _ymd_or_null(new.value ->> 'starts');
  if s is null or s < current_date - 1 or s > current_date + 1 then
    raise exception 'A warning starts today.';
  end if;
  if screening_match(coalesce(new.value ->> 'text', '')) is not null then
    raise exception 'That wording can''t go on a page. Please rephrase it.';
  end if;
  select count(*) into n from contributions
   where contributor = uid::text and kind = 'area_warning' and created_at > now() - interval '24 hours';
  if n >= 5 then
    raise exception 'You’ve raised a lot of warnings today — try again tomorrow.';
  end if;
  return new;
end $function$;

-- guard_connection_not_blocked() · may call: anon, authenticated, public, service_role
CREATE OR REPLACE FUNCTION public.guard_connection_not_blocked()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
begin
  if exists (
    select 1 from blocked_users
     where (blocker = new.addressee and blocked = new.requester)
        or (blocker = new.requester and blocked = new.addressee)
  ) then
    raise exception 'you cannot send this climber a friend request';
  end if;
  return new;
end;
$function$;

-- guard_connection_parties_immutable() · may call: anon, authenticated, public, service_role
CREATE OR REPLACE FUNCTION public.guard_connection_parties_immutable()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
begin
  if new.requester is distinct from old.requester or new.addressee is distinct from old.addressee then
    raise exception 'a connection cannot change who it is between';
  end if;
  if new.note is distinct from old.note then
    raise exception 'a request note cannot be edited';
  end if;
  if new.status is distinct from old.status then
    new.responded_at := now();
  end if;
  return new;
end;
$function$;

-- guard_connection_request_rules() · may call: anon, authenticated, public, service_role
CREATE OR REPLACE FUNCTION public.guard_connection_request_rules()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  v_pref  text;
  v_last  timestamptz;
begin
  -- An abandoned or declined request (90+ days old) in EITHER direction is cleared, not counted against anyone.
  -- The 21-day wait after a decline reads connection_events, not this row, so it still holds.
  perform set_config('app.expiring_request', 'on', true);
  delete from connections
   where least(requester, addressee) = least(new.requester, new.addressee)
     and greatest(requester, addressee) = greatest(new.requester, new.addressee)
     and status in ('pending', 'declined') and created_at < now() - interval '90 days';
  perform set_config('app.expiring_request', '', true);

  select requests_from into v_pref from profiles where id = new.addressee;
  if v_pref = 'nobody' then
    raise exception 'This climber isn’t accepting friend requests.';
  elsif v_pref = 'friends_of_friends' and not exists (
      select 1 from connections a join connections b
        on (case when a.requester = new.requester then a.addressee else a.requester end)
         = (case when b.requester = new.addressee then b.addressee else b.requester end)
       where a.status = 'accepted' and b.status = 'accepted'
         and (a.requester = new.requester or a.addressee = new.requester)
         and (b.requester = new.addressee or b.addressee = new.addressee)) then
    raise exception 'This climber only accepts friend requests from friends of their friends.';
  end if;

  select max(at) into v_last from connection_events
   where requester = new.requester and addressee = new.addressee and kind in ('withdrawn', 'declined')
     and at > now() - interval '21 days';
  if v_last is not null then
    raise exception 'You asked this climber recently — you can ask again after %.', to_char(v_last + interval '21 days', 'FMMonth FMDD');
  end if;

  if (select count(*) from connection_events
       where requester = new.requester and kind = 'requested' and at > now() - interval '7 days') >= 50 then
    raise exception 'You’ve sent a lot of friend requests this week — try again in a few days.';
  end if;
  return new;
end;
$function$;

-- guard_contribution_status() · may call: anon, authenticated, public, service_role
CREATE OR REPLACE FUNCTION public.guard_contribution_status()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare page jsonb;
begin
  if tg_op = 'INSERT' then
    new.status      := 'pending';
    new.reviewed_by := null;
    new.reviewed_at := null;
    new.review_note := null;
    new.prior_value := null;                                   -- 0530: never the submitter's to set
    return new;
  end if;
  -- 0641: the mark is set once, at insert.
  new.challenges_lock := old.challenges_lock;
  -- 0530: a reviewer moves field edits; everything else still needs an admin.
  if new.status is distinct from old.status
     and not (is_admin(auth.uid()) or (old.kind = 'field' and can_review(auth.uid()))) then
    raise exception 'only an admin can change a contribution''s review status (% -> %)',
      old.status, new.status;
  end if;
  -- 0641: a challenge to a locked field is the owner's alone to approve.
  -- (An edit sent while the field was open is not marked; whether the field is locked NOW is asked once per
  -- approval call, in approve_field_contribution below. Asked here, per row, the second row of one call saw
  -- the first already approved and read an empty field as locked.)
  if new.kind = 'field' and old.challenges_lock
     and new.status = 'approved' and old.status is distinct from 'approved'
     and (not is_admin(auth.uid()) or _is_review_bot(auth.uid())) then
    raise exception 'this edit corrects a detail that was locked; only the owner approves one'
      using errcode = '42501';
  end if;
  -- 0641: what the owner approved, only the owner takes back. Without this a reviewer (or the autopilot's
  -- account) undid the owner's approval of a correction, which put the old value back on a locked field
  -- and dropped the lock, and could then approve a different waiting value in its place.
  if new.kind = 'field' and old.status = 'approved' and new.status is distinct from 'approved'
     and (not is_admin(auth.uid()) or _is_review_bot(auth.uid()))
     and (old.challenges_lock
          or (old.reviewed_by is not null and is_admin(old.reviewed_by) and not _is_review_bot(old.reviewed_by))) then
    raise exception 'the owner approved this edit; only the owner takes it back'
      using errcode = '42501';
  end if;
  -- ...and a take-back CHANGES the field (the old value returns), so it answers to the lock like any
  -- change: when the field is locked by anything other than this approval's own "Approved by ClimbMatch"
  -- row (the owner's hand lock, the research ledger, or the computed rule), it is the owner's alone. The
  -- third review had the autopilot's account approve an edit on an open field, wait for a batch to lock
  -- it, take its approval back (which also dropped the lock), then file and approve a value of its own.
  if new.kind = 'field' and old.status = 'approved' and new.status is distinct from 'approved'
     and old.route_id is not null and old.field is not null
     and (not is_admin(auth.uid()) or _is_review_bot(auth.uid()))
     and (old.field in ('name', 'discipline', 'rockStyle')
          -- ^ identity: once on file it is the owner's. Discipline is never written to its column by an
          --   approval, so on a route with an empty column the computed lock never engaged, and a
          --   non-owner could approve one, take it back and approve another.
          or exists (select 1 from contributions x
                      where x.id <> old.id and x.route_id = old.route_id and x.kind = 'field'
                        and x.field = old.field and x.status = 'approved'
                        and (x.challenges_lock
                             or (x.reviewed_by is not null and is_admin(x.reviewed_by) and not _is_review_bot(x.reviewed_by))))
          -- ^ an approval of the OWNER's stands on this field: the field is the owner's, and taking an
          --   older approval out from under it can still move the column (when the column refused the
          --   owner's value it holds the older one).
          or exists (select 1 from route_field_confidence f
                   where f.route_id = old.route_id and f.field = old.field and f.level = 'high'
                     and f.reason is distinct from 'Approved by ClimbMatch')
          or exists (select 1 from route_field_evidence e join contribution_fields cf
                              on cf.column_name = split_part(e.field, '/', 1)
                      where e.route_id = old.route_id and cf.form_key = old.field
                        and e.level in ('locked', 'locked-1src'))
          -- the computed rule's own locks (0406), spelled out: _route_field_level_for reads the override
          -- row first, so it would answer with this approval's own lock
          or exists (select 1 from routes r join contribution_fields f on f.form_key = old.field
                      where r.id = old.route_id
                        and ((old.field = 'grade' and r.discipline in ('sport', 'trad', 'toprope', 'bouldering', 'ice', 'aid', 'mixed'))
                             or (r.verif is not null and r.verif ->> 'status' = 'verified')
                             or (f.is_gear and r.gear_confidence = 'verified')))) then
    raise exception 'this detail is locked now; only the owner takes back an edit to it'
      using errcode = '42501';
  end if;
  -- 0553: an approval that would take something off the page AS IT IS NOW is the owner's alone.
  if new.kind = 'field' and new.field is not null
     and new.status = 'approved' and old.status is distinct from 'approved'
     and (not is_admin(auth.uid()) or _is_review_bot(auth.uid())) then
    if new.route_id is not null then
      page := route_field_page_value(new.route_id, new.field);
    elsif new.area_id is not null then
      page := _area_field_value(new.area_id, new.field);
    end if;
    if _edit_removes(page, coalesce(new.applied_value, new.value)) then
      raise exception 'this edit would take something off the page as it is now (a field cleared, fewer rows or fewer map pins); only the owner approves a removal'
        using errcode = '42501';
    end if;
  end if;
  return new;
end $function$;

-- guard_crew_invite_not_blocked() · may call: anon, authenticated, public, service_role
CREATE OR REPLACE FUNCTION public.guard_crew_invite_not_blocked()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  v_from text;
begin
  -- Someone else did the adding: the invitee must not have blocked the inviter (0094).
  if new.invited_by is not null and new.invited_by <> new.user_id then
    -- The inviter's own block (0706): said plainly, and only ever to them.
    if new.invited_by = auth.uid()
       and exists (select 1 from blocked_users where blocker = new.invited_by and blocked = new.user_id) then
      raise exception 'You’ve blocked this climber. Unblock them to invite them.';
    end if;
    if exists (select 1 from blocked_users where blocker = new.user_id and blocked = new.invited_by) then
      -- Says nothing about a block, exactly as the message guard does not.
      raise exception 'this climber cannot be added to your crew';
    end if;
    -- ...and must take invites from them (0687).
    if not private.crew_invite_allowed(new.invited_by, new.user_id) then
      select crew_invites_from into v_from from profiles where id = new.user_id;
      if v_from = 'friends' then
        raise exception 'This climber only takes crew invites from friends.';
      end if;
      raise exception 'This climber isn’t taking crew invites.';
    end if;
  end if;
  -- The climber added themselves (a request to join): the crew's organizer must not have blocked them.
  if (new.invited_by is null or new.invited_by = new.user_id) and exists (
    select 1 from crews c join blocked_users b on b.blocker = c.created_by and b.blocked = new.user_id
    where c.id = new.crew_id
  ) then
    raise exception 'this crew is not taking your request';
  end if;
  return new;
end;
$function$;

-- guard_difficulty_rating_target_immutable() · may call: anon, authenticated, public, service_role
CREATE OR REPLACE FUNCTION public.guard_difficulty_rating_target_immutable()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_temp'
AS $function$
begin
  if new.route_id is distinct from old.route_id
     or new.axis is distinct from old.axis
     or new.user_id is distinct from old.user_id then
    raise exception 'a difficulty rating cannot change which route, axis or climber it belongs to';
  end if;
  new.updated_at := now();
  return new;
end;
$function$;

-- guard_field_contribution() · may call: service_role
CREATE OR REPLACE FUNCTION public.guard_field_contribution()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  uid   uuid := auth.uid();
  n     int;
  cap   int;
  young boolean;
  why   text;
begin
  new.challenges_lock := false;                                -- 0641: never the submitter's to set
  -- Nor is WHEN it was sent. created_at was the sender's to write, and the replace rule (the older
  -- waiting row goes) and the daily cap both read it: a climber sent a 2099 date to keep three waiting
  -- rows on one field, and back-dated 26 edits past a cap of 20. The service key (imports) keeps its own.
  if uid is not null and not is_admin(uid) then
    new.created_at := now();
  end if;
  if new.kind in ('new_route', 'new_area') then
    if uid is null or is_admin(uid) then return new; end if;
    if not coalesce(can_contribute_fields(uid), false) then
      raise exception 'Adding climbs and areas is paused on your account. You can appeal from the form.';
    end if;
    select created_at > now() - interval '7 days' into young from profiles where id = uid;
    cap := case when coalesce(young, true) then 2 else 5 end;
    select count(*) into n from contributions
     where contributor = uid::text and kind in ('new_route', 'new_area') and created_at > now() - interval '24 hours';
    if n >= cap then
      raise exception 'You’ve added a lot of climbs and areas today — try again tomorrow.';
    end if;
    -- 0530: the proposal's text passes the same screening floor.
    if screening_match(coalesce(new.value::text, '')) is not null then
      raise exception 'That wording can''t go on a route page. Please rephrase it.';
    end if;
    return new;
  end if;

  if new.kind <> 'field' then return new; end if;
  new.applied_value := null;

  if uid is not null and not is_admin(uid) and not coalesce(can_contribute_fields(uid), false) then
    raise exception 'Editing is paused on your account. You can still flag something that looks wrong, and you can appeal from the edit sheet.';
  end if;

  -- 0641: a locked field takes a held challenge with a reason; identity fields stay flag-only.
  -- The review autopilot's account is an admin, and it files its own edit to fix a flag: without this it
  -- walked through the lock unmarked and approved itself, renaming a route in the independent review's
  -- test. It is held to the climber's rule here, so its edit to a locked field is refused or marked.
  if new.route_id is not null and new.field is not null
     and (not is_admin(uid) or _is_review_bot(uid))
     and route_field_level(new.route_id, new.field) = 'high' then
    if new.field in ('name', 'discipline', 'rockStyle') then
      raise exception 'This detail is locked; flag it instead if it is wrong.';
    end if;
    if char_length(btrim(coalesce(new.reason, ''))) < 10 then
      raise exception 'This detail is locked. Say why it is wrong (at least 10 characters) to send a correction.';
    end if;
    if screening_match(new.reason) is not null then
      raise exception 'That wording can''t go on a route page. Please rephrase it.';
    end if;
    new.challenges_lock := true;
  end if;

  -- 0530: the value itself (admins included — a typo in the owner's own value is still a typo).
  why := _field_value_problem(new.route_id, new.area_id, new.field, new.value);
  if why is not null then raise exception '%', why using errcode = 'P0001'; end if;

  if not is_admin(uid) then
    select created_at > now() - interval '7 days' into young from profiles where id = uid;
    cap := case when coalesce(young, true) then 5 else 20 end;
    -- 0652: the cap counts SENDS, not the rows that are left. Taking an edit back (0611) and replacing a waiting
    -- one both delete the row, so counting rows let one field be re-sent without limit (30 accepted against a cap
    -- of 20 in the first review). contribution_sends keeps one line per accepted field edit for two days. The
    -- larger of the two counts is used, so edits sent before this migration still count on the day it lands.
    select greatest(
             (select count(*) from contributions
               where contributor = uid::text and kind = 'field' and created_at > now() - interval '24 hours'),
             (select count(*) from contribution_sends s
               where s.user_id = uid and s.sent_at > now() - interval '24 hours')) into n;
    if n >= cap then
      raise exception 'You’ve suggested a lot of edits today — try again tomorrow.';
    end if;
    if uid is not null then                                    -- the service key has no account to count against
      delete from contribution_sends s where s.user_id = uid and s.sent_at < now() - interval '2 days';
      insert into contribution_sends (user_id) values (uid);
    end if;
  end if;
  return new;
end;
$function$;

-- guard_group_event_capacity() · may call: service_role
CREATE OR REPLACE FUNCTION public.guard_group_event_capacity()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare cap int; n int;
begin
  select capacity into cap from group_events where id = new.event_id for update;
  new.promoted_at := null;
  if cap is not null and cap > 0 then
    select count(*) into n from group_event_rsvps where event_id = new.event_id and status = 'going';
    new.status := case when n >= cap then 'waitlist' else 'going' end;
  else
    new.status := 'going';
  end if;
  return new;
end $function$;

-- guard_group_event_not_past() · may call: anon, authenticated, public, service_role
CREATE OR REPLACE FUNCTION public.guard_group_event_not_past()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare d date;
begin
  select event_date into d from group_events where id = new.event_id;
  if d is not null and d < (now() at time zone 'utc')::date - 1 then
    raise exception 'This event has ended' using errcode = 'P0001';
  end if;
  return new;
end $function$;

-- guard_group_event_update() · may call: anon, authenticated, public, service_role
CREATE OR REPLACE FUNCTION public.guard_group_event_update()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
begin
  if new.group_id is distinct from old.group_id or new.host is distinct from old.host then
    raise exception 'an event cannot move groups or change host';
  end if;
  return new;
end $function$;

-- guard_group_immutable_owner() · may call: anon, authenticated, public, service_role
CREATE OR REPLACE FUNCTION public.guard_group_immutable_owner()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
begin
  if new.created_by is distinct from old.created_by then
    raise exception 'a group cannot change who created it';
  end if;
  return new;
end;
$function$;

-- guard_group_post_update() · may call: anon, authenticated, public, service_role
CREATE OR REPLACE FUNCTION public.guard_group_post_update()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
begin
  if new.group_id is distinct from old.group_id or new.author is distinct from old.author or new.created_at is distinct from old.created_at then
    raise exception 'a post cannot move groups or change author';
  end if;
  if (new.pinned is distinct from old.pinned or new.pinned_at is distinct from old.pinned_at) and not is_group_manager(old.group_id) then
    raise exception 'only an organizer or moderator can pin a post';
  end if;
  if (new.body is distinct from old.body or new.photos is distinct from old.photos or new.photo_alts is distinct from old.photo_alts or new.edited is distinct from old.edited)
     and old.author is distinct from auth.uid() then
    raise exception 'only the author can edit a post';
  end if;
  return new;
end $function$;

-- guard_group_report_update() · may call: anon, authenticated, public, service_role
CREATE OR REPLACE FUNCTION public.guard_group_report_update()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
begin
  if new.group_id is distinct from old.group_id or new.target_kind is distinct from old.target_kind
     or new.target_id is distinct from old.target_id or new.reported_user is distinct from old.reported_user
     or new.reporter is distinct from old.reporter or new.reason is distinct from old.reason
     or new.detail is distinct from old.detail or new.snapshot is distinct from old.snapshot
     or new.created_at is distinct from old.created_at then
    raise exception 'a report can only be resolved or dismissed';
  end if;
  new.resolved_by := auth.uid();
  new.resolved_at := case when new.status = 'open' then null else now() end;
  return new;
end $function$;

-- guard_hazard_vote_target_immutable() · may call: anon, authenticated, public, service_role
CREATE OR REPLACE FUNCTION public.guard_hazard_vote_target_immutable()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
begin
  if new.route_id is distinct from old.route_id
     or new.hazard_label is distinct from old.hazard_label
     or new.user_id is distinct from old.user_id then
    raise exception 'a hazard vote cannot change which hazard or climber it belongs to';
  end if;
  new.updated_at := now();
  return new;
end;
$function$;

-- guard_message_image_from_stranger() · may call: anon, authenticated, public, service_role
CREATE OR REPLACE FUNCTION public.guard_message_image_from_stranger()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
begin
  if coalesce(new.image_url, '') = '' and coalesce(new.video_path, '') = '' then return new; end if;
  if exists (select 1 from connections c where c.status = 'accepted'
              and least(c.requester, c.addressee) = least(new.sender_id, new.recipient_id)
              and greatest(c.requester, c.addressee) = greatest(new.sender_id, new.recipient_id))
     or exists (select 1 from crew_members a join crew_members b on a.crew_id = b.crew_id
                 where a.user_id = new.sender_id and b.user_id = new.recipient_id
                   and a.status = 'confirmed' and b.status = 'confirmed')
     or exists (select 1 from messages m where m.sender_id = new.recipient_id and m.recipient_id = new.sender_id) then
    return new;
  end if;
  raise exception 'Photos and videos can be sent once you’re friends, or after they reply.';
end;
$function$;

-- guard_message_not_blocked() · may call: anon, authenticated, public, service_role
CREATE OR REPLACE FUNCTION public.guard_message_not_blocked()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
begin
  if exists (
    select 1 from blocked_users
    where blocker = new.recipient_id and blocked = new.sender_id
  ) then
    -- Deliberately does not say "you are blocked". Confirming a block to the blocked party
    -- is the same leak the select policy refuses.
    raise exception 'you cannot message this climber';
  end if;
  return new;
end;
$function$;

-- guard_message_update() · may call: anon, authenticated, public, service_role
CREATE OR REPLACE FUNCTION public.guard_message_update()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_temp'
AS $function$
begin
  if new.sender_id is distinct from old.sender_id
     or new.recipient_id is distinct from old.recipient_id
     or new.body is distinct from old.body
     or new.image_url is distinct from old.image_url
     or new.video_path is distinct from old.video_path
     or new.created_at is distinct from old.created_at then
    raise exception 'a sent message cannot be rewritten';
  end if;
  return new;
end;
$function$;

-- guard_moderation_column() · may call: anon, authenticated, public, service_role
CREATE OR REPLACE FUNCTION public.guard_moderation_column()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_temp'
AS $function$
begin
  if coalesce(current_setting('app.moderation_bypass', true), '') = 'on' then
    return new;
  end if;
  if tg_op = 'INSERT' then
    new.moderation := 'visible';
  elsif new.moderation is distinct from old.moderation then
    raise exception 'content is taken down or restored only through ClimbMatch Safety';
  end if;
  return new;
end;
$function$;

-- guard_notice_update() · may call: anon, authenticated, public, service_role
CREATE OR REPLACE FUNCTION public.guard_notice_update()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_temp'
AS $function$
begin
  if new.user_id is distinct from old.user_id
     or new.kind  is distinct from old.kind
     or new.title is distinct from old.title
     or new.body  is distinct from old.body
     or new.link  is distinct from old.link
     or new.created_at is distinct from old.created_at then
    raise exception 'a notice cannot be rewritten';
  end if;
  return new;
end;
$function$;

-- guard_route_rating_target_immutable() · may call: anon, authenticated, public, service_role
CREATE OR REPLACE FUNCTION public.guard_route_rating_target_immutable()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_temp'
AS $function$
begin
  if new.route_id is distinct from old.route_id or new.user_id is distinct from old.user_id then
    raise exception 'a route rating cannot change which route or climber it belongs to';
  end if;
  new.updated_at := now();
  return new;
end;
$function$;

-- guard_vouch_not_blocked() · may call: anon, authenticated, public, service_role
CREATE OR REPLACE FUNCTION public.guard_vouch_not_blocked()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
begin
  if tg_op = 'UPDATE'
     and new.reason is not distinct from old.reason
     and new.from_id is not distinct from old.from_id
     and new.to_id is not distinct from old.to_id
     and (new.log_id is null or new.log_id is not distinct from old.log_id)
     and (new.trip_crew is null or new.trip_crew is not distinct from old.trip_crew)
     and (new.trip_date is null or new.trip_date is not distinct from old.trip_date) then
    return new;
  end if;
  if exists (select 1 from blocked_users where blocker = new.to_id and blocked = new.from_id) then
    raise exception 'you cannot vouch for this climber';
  end if;
  return new;
end;
$function$;

-- handle_new_user() · may call: anon, authenticated, public, service_role
CREATE OR REPLACE FUNCTION public.handle_new_user()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
begin
  insert into public.profiles (id, name)
  values (new.id, coalesce(new.raw_user_meta_data->>'name', 'Climber'));
  return new;
end; $function$;

-- is_active_user(uid uuid) · may call: authenticated, service_role
CREATE OR REPLACE FUNCTION public.is_active_user(uid uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select case when uid is not distinct from auth.uid() or (auth.role() = 'service_role' or is_admin(auth.uid()))
              then private.is_active_user(uid) end;
$function$;

-- is_admin(uid uuid) · may call: anon, authenticated, public, service_role
CREATE OR REPLACE FUNCTION public.is_admin(uid uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE
AS $function$
  select exists(select 1 from profiles where id = uid and is_admin);
$function$;

-- is_group_invited(gid uuid) · may call: anon, authenticated, public, service_role
CREATE OR REPLACE FUNCTION public.is_group_invited(gid uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select exists (
    select 1 from group_members
    where group_id = gid and user_id = auth.uid() and status = 'invited'
  );
$function$;

-- is_group_manager(gid uuid) · may call: anon, authenticated, public, service_role
CREATE OR REPLACE FUNCTION public.is_group_manager(gid uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select exists (
    select 1 from group_members
    where group_id = gid and user_id = auth.uid()
      and status = 'active' and role in ('owner','moderator')
  );
$function$;

-- is_group_member(gid uuid) · may call: anon, authenticated, public, service_role
CREATE OR REPLACE FUNCTION public.is_group_member(gid uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select exists (
    select 1 from group_members
    where group_id = gid and user_id = auth.uid() and status = 'active'
  );
$function$;

-- is_group_owner(gid uuid) · may call: authenticated, service_role
CREATE OR REPLACE FUNCTION public.is_group_owner(gid uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select exists (
    select 1 from group_members
    where group_id = gid and user_id = auth.uid() and status = 'active' and role = 'owner'
  );
$function$;

-- is_invited_to_group_event(eid uuid) · may call: authenticated, service_role
CREATE OR REPLACE FUNCTION public.is_invited_to_group_event(eid uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select exists (select 1 from group_event_invites i where i.event_id = eid and i.invitee = auth.uid());
$function$;

-- is_my_friend(p_other uuid) · may call: anon, authenticated, service_role
CREATE OR REPLACE FUNCTION public.is_my_friend(p_other uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select auth.uid() is not null and p_other is not null and exists (
    select 1 from connections c
     where c.status = 'accepted'
       and ((c.requester = auth.uid() and c.addressee = p_other)
         or (c.addressee = auth.uid() and c.requester = p_other)));
$function$;

-- is_owner() · may call: anon, authenticated, service_role
CREATE OR REPLACE FUNCTION public.is_owner()
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select auth.uid() is not null and coalesce(is_admin(auth.uid()), false) and not _is_review_bot(auth.uid());
$function$;

-- join_group(gid uuid, answers jsonb, agreed_rules boolean) · may call: authenticated, service_role
CREATE OR REPLACE FUNCTION public.join_group(gid uuid, answers jsonb DEFAULT '[]'::jsonb, agreed_rules boolean DEFAULT false)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  g    groups%rowtype;
  me   uuid := auth.uid();
  qs   jsonb;
  q    jsonb;
  a    text;
  n    int;
  i    int;
  snap jsonb := '[]'::jsonb;
  has_rules boolean;
begin
  if auth.uid() is not null and not public.is_active_user(auth.uid()) then
    raise exception 'This account cannot post right now.' using errcode = '42501';
  end if;
  if me is null then raise exception 'Sign in to join a group' using errcode = '42501'; end if;
  select * into g from groups where id = gid;
  if not found then raise exception 'That group no longer exists' using errcode = 'P0002'; end if;
  if g.visibility <> 'public' then raise exception 'This group is invite only' using errcode = '42501'; end if;
  if exists (select 1 from group_bans b where b.group_id = gid and b.user_id = me) then
    raise exception 'You can’t join this group' using errcode = '42501';
  end if;
  if exists (select 1 from group_members m where m.group_id = gid and m.user_id = me) then
    raise exception 'You have already asked to join, been invited to, or joined this group' using errcode = '23505';
  end if;
  has_rules := jsonb_array_length(coalesce(g.rules, '[]'::jsonb)) > 0;
  if has_rules and not coalesce(agreed_rules, false) then
    raise exception 'Please agree to the group’s rules' using errcode = '23514';
  end if;

  if g.policy = 'open' then
    insert into group_members (group_id, user_id, role, status, rules_agreed_at)
      values (gid, me, 'member', 'active', case when has_rules then now() end);
    delete from group_join_declines d where d.group_id = gid and d.user_id = me;
    return 'active';
  end if;

  if answers is null or jsonb_typeof(answers) <> 'array' then answers := '[]'::jsonb; end if;
  qs := coalesce(g.join_questions, '[]'::jsonb);
  n := jsonb_array_length(qs);
  for i in 0 .. n - 1 loop
    q := qs -> i;
    a := btrim(coalesce(answers ->> i, ''));
    if length(a) > 1000 then
      raise exception 'Your answer to "%" is too long — 1000 characters at most', q ->> 'prompt' using errcode = '22001';
    end if;
    if a = '' and coalesce((q ->> 'required')::boolean, false) then
      raise exception 'Please answer: %', q ->> 'prompt' using errcode = '23514';
    end if;
    if a <> '' and q ->> 'type' = 'choice'
       and not exists (select 1 from jsonb_array_elements_text(q -> 'options') o where o = a) then
      raise exception 'Pick one of the listed answers for: %', q ->> 'prompt' using errcode = '23514';
    end if;
    snap := snap || jsonb_build_array(jsonb_build_object('prompt', q ->> 'prompt', 'type', q ->> 'type', 'answer', a));
  end loop;

  insert into group_members (group_id, user_id, role, status, rules_agreed_at)
    values (gid, me, 'member', 'pending', case when has_rules then now() end);
  if n > 0 then
    insert into group_join_answers (group_id, user_id, answers) values (gid, me, snap);
  end if;
  delete from group_join_declines d where d.group_id = gid and d.user_id = me;
  return 'pending';
end $function$;

-- km_between(lat1 double precision, lng1 double precision, lat2 double precision, lng2 double precision) · may call: anon, authenticated, public, service_role
CREATE OR REPLACE FUNCTION public.km_between(lat1 double precision, lng1 double precision, lat2 double precision, lng2 double precision)
 RETURNS double precision
 LANGUAGE sql
 IMMUTABLE PARALLEL SAFE
AS $function$
  select 2 * 6371.0088 * asin(least(1, sqrt(
    power(sin(radians(lat2 - lat1) / 2), 2)
    + cos(radians(lat1)) * cos(radians(lat2)) * power(sin(radians(lng2 - lng1) / 2), 2))))
$function$;

-- leaderboard(p_scope text, p_area_id text, p_radius_mi integer) · may call: authenticated, service_role
CREATE OR REPLACE FUNCTION public.leaderboard(p_scope text, p_area_id text DEFAULT NULL::text, p_radius_mi integer DEFAULT 120)
 RETURNS TABLE(user_id uuid, is_me boolean, name text, username text, show_name boolean, avatar text, location text, disciplines jsonb, dist_mi integer, no_origin boolean, vouches integer, contribs integer, stats jsonb)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
#variable_conflict use_column
declare
  me uuid := auth.uid();
  r double precision := least(greatest(coalesce(p_radius_mi, 120), 10), 500);
  o_lat double precision; o_lng double precision;
  a_path ltree;
begin
  if me is null then raise exception 'sign in to see rankings'; end if;
  if p_scope is null or p_scope not in ('overall', 'near', 'friends', 'area') then
    raise exception 'unknown scope %', p_scope;
  end if;
  if p_scope = 'near' then
    select z.lat, z.lng into o_lat, o_lng
      from profile_zips pz join zip_centroids z on z.zip = pz.zip where pz.user_id = me;
  end if;
  if p_scope = 'area' then
    select a.path into a_path from areas a where a.id = p_area_id;
    if a_path is null then raise exception 'unknown area %', p_area_id; end if;
  end if;

  return query
  with people as (
    select p.id, (p.id = me) as is_me, case when p.show_name or p.id = me then p.name end as name, p.username, p.show_name, p.avatar, p.location, p.disciplines, coalesce(p.show_on_ranks, true) as ranks_ok,
           case when p_scope = 'near' and o_lat is not null then (
             select 3958.8 * 2 * asin(sqrt(
                      power(sin(radians(z.lat - o_lat) / 2), 2)
                    + cos(radians(o_lat)) * cos(radians(z.lat)) * power(sin(radians(z.lng - o_lng) / 2), 2)))
               from profile_zips pz join zip_centroids z on z.zip = pz.zip where pz.user_id = p.id)
           end as miles
      from profiles p
     where (p.id = me or (coalesce(p.show_on_ranks, true) and private.is_active_user(p.id)))
       and not profile_owner_blocked_me(p.id)
       and not exists (select 1 from blocked_users b where b.blocker = me and b.blocked = p.id)
       and (p_scope <> 'friends' or p.id = me
            or exists (select 1 from connections c where c.status = 'accepted'
                        and ((c.requester = me and c.addressee = p.id) or (c.addressee = me and c.requester = p.id))))
  ),
  scoped as (
    select * from people pe
     where p_scope <> 'near' or pe.is_me or (pe.miles is not null and pe.miles <= r)
  ),
  -- WHICH logs count is rankable_logs (0203). A conditions report is not a climb, so it is dropped
  -- here, before the first-log order. gps: the log's own track is a recording of the climb (rankable_logs).
  counted0 as (
    select rl.id, rl.user_id, rl.route_id, rl.date_climbed, lower(coalesce(rl.tick_type, '')) as tt, rl.tier,
           cl.summited, rl.created_at, coalesce(ro.classic, false) as classic, ro.area_id, ro.discipline as raw_disc,
           case when ro.discipline = 'rock' then 'trad' else ro.discipline end as disc,
           case when coalesce(ro.gain_ft, 0) > 0 then ro.gain_ft
                when coalesce(ro.length_m, 0) > 0 then round(ro.length_m * 3.28084) else 0 end as climb_ft,
           coalesce(rl.gps, false) as gps,
           (rl.date_climbed >= current_date - 365) as recent,
           (rl.date_climbed >= date_trunc('month', now() at time zone 'America/Los_Angeles')::date) as this_mo,
           rank_grade(ro.grade_system, ro.grade_num) as g
      from rankable_logs(array(select sc.id from scoped sc)) rl
      join climb_logs cl on cl.id = rl.id
      join routes ro on ro.id = rl.route_id
      join areas ra on ra.id = ro.area_id
     where (p_scope <> 'area' or ra.path <@ a_path)
       and lower(coalesce(rl.tick_type, '')) <> 'conditions'
  ),
  -- w: what a climb is worth on Send and Onsight points -- 1 when a partner confirmed it or a GPS
  -- recording backs it, else 0 (0568). The effort boards count every climb and never read w.
  counted as (
    select c.*,
           (c.tt not in ('attempt', 'turned around', 'fell', 'hung', 'project')) as sent,
           row_number() over (partition by c.user_id, c.route_id order by c.date_climbed, c.created_at, c.id) as nth_on_route,
           greatest(0, c.g - case when c.tt in ('top-rope', 'follow') then 0.25 else 0 end) as g_style,
           case when c.tier = 'confirmed' or c.gps then 1.0 else 0 end::numeric as w
      from counted0 c
  ),
  -- every log under each discipline key it ranks on: sport and trad also rank as rock
  vkeys as (
    select vl.*, k from counted vl
    cross join lateral unnest(case when vl.disc in ('sport', 'trad') then array[vl.disc, 'rock'] else array[vl.disc] end) as k
  ),
  per_route as (
    select vl.user_id, vl.route_id, max(vl.disc) as disc,
           max((8 + vl.g_style * vl.g_style * 0.35) * vl.w) as pts,
           bool_or(vl.recent) as recent_any, bool_or(vl.classic) as classic
      from counted vl where vl.sent group by vl.user_id, vl.route_id
  ),
  route_keys as (
    select pr.*, k from per_route pr
    cross join lateral unnest(case when pr.disc in ('sport', 'trad') then array[pr.disc, 'rock'] else array[pr.disc] end) as k
  ),
  sends as (
    select rk.user_id,
           jsonb_object_agg(rk.k, jsonb_build_object('life', rk.life, 'yr', rk.yr)) as sends,
           jsonb_object_agg(rk.k, rk.pts) as points
      from (select user_id, k, count(*) as life, count(*) filter (where recent_any) as yr,
                   round(sum(pts)) as pts
              from route_keys group by user_id, k) rk
     group by rk.user_id
  ),
  totals as (
    select pr.user_id, round(sum(pr.pts)) as pts_all,
           count(*) filter (where pr.classic) as classics
      from per_route pr group by pr.user_id
  ),
  onsights as (
    select o.user_id,
           jsonb_object_agg(o.k, jsonb_build_object('life', o.life, 'yr', o.yr)) as onsights,
           jsonb_object_agg(o.k, o.pts) as onsight_pts
      from (select vl.user_id, k, count(*) as life, count(*) filter (where vl.recent) as yr,
                   round(sum((10 + vl.g * vl.g * 0.3) * vl.w)) as pts
              from counted vl
             cross join lateral unnest(case when vl.disc in ('sport', 'trad') then array[vl.disc, 'rock']
                                            when vl.disc = 'bouldering' then array['bouldering']
                                            else array[]::text[] end) as k
             where vl.tt in ('onsight', 'flash') and vl.nth_on_route = 1 and vl.w > 0
             group by vl.user_id, k) o
     group by o.user_id
  ),
  peaks as (
    select vl.user_id, count(distinct vl.area_id) as life,
           count(distinct vl.area_id) filter (where vl.recent) as yr
      from counted vl
     where (vl.tt = 'summit' or vl.summited is true) and vl.raw_disc in ('mountaineering', 'alpine', 'scrambling')
     group by vl.user_id
  ),
  base as (
    select vl.user_id, count(*) as logged,
           count(distinct vl.date_climbed) filter (where vl.recent) as days_yr,
           coalesce(sum(vl.climb_ft) filter (where vl.recent and vl.sent), 0) as vert_yr,
           count(distinct vl.date_climbed) filter (where vl.this_mo) as days_mo,
           coalesce(sum(vl.climb_ft) filter (where vl.this_mo and vl.sent), 0) as vert_mo,
           count(distinct vl.route_id) filter (where vl.this_mo and vl.sent) as sends_mo
      from counted vl group by vl.user_id
  ),
  -- the same counts per discipline key, so a discipline board never shows a career total
  by_key as (
    select bk.user_id, jsonb_object_agg(bk.k, jsonb_build_object(
             'logged', bk.logged, 'daysYr', bk.days_yr, 'vertYr', bk.vert_yr,
             'daysMo', bk.days_mo, 'vertMo', bk.vert_mo, 'sendsMo', bk.sends_mo,
             'classics', bk.classics, 'peaks', jsonb_build_object('life', bk.pk_life, 'yr', bk.pk_yr))) as by
      from (select vk.user_id, vk.k, count(*) as logged,
                   count(distinct vk.date_climbed) filter (where vk.recent) as days_yr,
                   coalesce(sum(vk.climb_ft) filter (where vk.recent and vk.sent), 0) as vert_yr,
                   count(distinct vk.date_climbed) filter (where vk.this_mo) as days_mo,
                   coalesce(sum(vk.climb_ft) filter (where vk.this_mo and vk.sent), 0) as vert_mo,
                   count(distinct vk.route_id) filter (where vk.this_mo and vk.sent) as sends_mo,
                   count(distinct vk.route_id) filter (where vk.sent and vk.classic) as classics,
                   count(distinct vk.area_id) filter (where (vk.tt = 'summit' or vk.summited is true) and vk.raw_disc in ('mountaineering', 'alpine', 'scrambling')) as pk_life,
                   count(distinct vk.area_id) filter (where (vk.tt = 'summit' or vk.summited is true) and vk.raw_disc in ('mountaineering', 'alpine', 'scrambling') and vk.recent) as pk_yr
              from vkeys vk group by vk.user_id, vk.k) bk
     group by bk.user_id
  ),
  stats as (
    select b.user_id, jsonb_build_object('all', jsonb_build_object(
             'logged', b.logged, 'daysYr', b.days_yr, 'vertYr', b.vert_yr,
             'daysMo', b.days_mo, 'vertMo', b.vert_mo, 'sendsMo', b.sends_mo,
             'classics', coalesce(t.classics, 0),
             'sends', coalesce(s.sends, '{}'::jsonb),
             'points', coalesce(s.points, '{}'::jsonb) || jsonb_build_object('all', coalesce(t.pts_all, 0)),
             'onsights', coalesce(o.onsights, '{}'::jsonb),
             'onsightPts', coalesce(o.onsight_pts, '{}'::jsonb),
             'peaks', jsonb_build_object('life', coalesce(pk.life, 0), 'yr', coalesce(pk.yr, 0)),
             'by', coalesce(bk.by, '{}'::jsonb))) as st
      from base b
      left join sends s on s.user_id = b.user_id
      left join totals t on t.user_id = b.user_id
      left join onsights o on o.user_id = b.user_id
      left join peaks pk on pk.user_id = b.user_id
      left join by_key bk on bk.user_id = b.user_id
  ),
  rows0 as (
  select s.id as uid, s.is_me, s.name, s.username, s.show_name, s.avatar, s.location, s.disciplines,
         case when p_scope = 'near' and not s.is_me and s.miles is not null
              then (greatest(1, ceil(s.miles / 5.0)) * 5)::integer end as dist_mi,
         (p_scope = 'near' and o_lat is null) as no_origin,
         (select count(distinct vo.from_id)::integer from vouches vo where vo.to_id = s.id and vo.from_id <> s.id and private.vouch_shown(vo)) as vouches,
         -- contribution points (0333): the one ledger every contributor board reads; in the By-area
         -- scope, only what was added in that area or a place inside it
         (select coalesce(sum(cp.pts), 0)::integer from contribution_points() cp
           where cp.contributor = s.id::text and (p_scope <> 'area' or cp.area_path <@ a_path)) as contribs,
         st.st as st, s.ranks_ok
    from scoped s
    left join stats st on st.user_id = s.id
   where p_scope <> 'area' or st.st is not null
      or exists (select 1 from contribution_points() cp where cp.contributor = s.id::text and cp.area_path <@ a_path)
  ),
  -- 0379: every board the Ranks tab can show, valued exactly as lib/Leaderboards.jsx values a real row:
  -- d = the Climbing type, b = the Ranking. A climber is returned when they are in the top 100 of ANY
  -- board, so each board's top 100 is exact at any population.
  metric as (
    select r.uid, r.is_me, d.disc, b.board, x.s, x.bd, r.vouches, r.contribs, r.disciplines
      from rows0 r
     cross join (values ('all'), ('sport'), ('trad'), ('toprope'), ('bouldering'), ('alpine'), ('mountaineering'),
                        ('scrambling'), ('ice'), ('mixed'), ('aid')) as d(disc)
     cross join lateral (select coalesce(r.st -> 'all', '{}'::jsonb) as s,
                                case when d.disc = 'all' then null
                                     else coalesce(r.st -> 'all' -> 'by' -> d.disc, '{}'::jsonb) end as bd) x
     cross join (values ('points'), ('onsight'), ('sendsYr'), ('peaksYr'), ('peaksLife'), ('vert'),
                        ('days'), ('classics_b'), ('contribs'), ('daysMo'), ('sendsMo'), ('vertMo')) as b(board)
     where r.ranks_ok
  ),
  scored as (
    select m.uid, m.is_me, 'all|' || m.disc || '|' || m.board as bkey,
           case m.board
             when 'points' then coalesce((m.s -> 'points' ->> m.disc)::numeric, 0)
             when 'onsight' then case when m.disc = 'all'
                  then coalesce((m.s -> 'onsightPts' ->> 'rock')::numeric, 0) + coalesce((m.s -> 'onsightPts' ->> 'bouldering')::numeric, 0)
                  else coalesce((m.s -> 'onsightPts' ->> m.disc)::numeric, 0) end
             when 'sendsYr' then coalesce((m.s -> 'sends' -> m.disc ->> 'yr')::numeric, 0)
             when 'peaksYr' then coalesce((coalesce(m.bd, m.s) -> 'peaks' ->> 'yr')::numeric, 0)
             when 'peaksLife' then coalesce((coalesce(m.bd, m.s) -> 'peaks' ->> 'life')::numeric, 0)
             when 'vert' then coalesce((coalesce(m.bd, m.s) ->> 'vertYr')::numeric, 0)
             when 'days' then coalesce((coalesce(m.bd, m.s) ->> 'daysYr')::numeric, 0)
             when 'classics_b' then coalesce((coalesce(m.bd, m.s) ->> 'classics')::numeric, 0)
             when 'contribs' then coalesce(m.contribs, 0)
             when 'daysMo' then coalesce((coalesce(m.bd, m.s) ->> 'daysMo')::numeric, 0)
             when 'sendsMo' then coalesce((coalesce(m.bd, m.s) ->> 'sendsMo')::numeric, 0)
             when 'vertMo' then coalesce((coalesce(m.bd, m.s) ->> 'vertMo')::numeric, 0)
           end as val,
           -- who a discipline board lists (the app's peopleForBoard): anyone with a log or a send in
           -- that discipline, or who climbs it by their profile
           (m.disc = 'all' or m.is_me
            or coalesce((m.s -> 'sends' -> m.disc ->> 'life')::numeric, 0) > 0
            or coalesce((m.bd ->> 'logged')::numeric, 0) > 0
            or (jsonb_typeof(m.disciplines) = 'array' and m.disciplines ? m.disc)) as eligible
      from metric m
  ),
  -- only a score above 0 is ranked, and equal scores share a rank (1, 2, 2, 4)
  ranked_b as (
    select sc.uid, sc.is_me, sc.bkey, sc.val,
           rank() over (partition by sc.bkey order by sc.val desc) as rnk,
           count(*) over (partition by sc.bkey) as n
      from scored sc where sc.eligible and sc.val > 0
  ),
  keep as (select distinct rb.uid from ranked_b rb where rb.rnk <= 100),
  -- your place and every board's size, so "You're #N of M" holds when you sit outside the top 100
  standing as (
    select jsonb_object_agg(g.bkey, jsonb_build_array(g.r, g.n)) as sd
      from (select rb.bkey, max(rb.n) as n, max(rb.rnk) filter (where rb.is_me) as r
              from ranked_b rb group by rb.bkey) g
  )
  select r.uid, r.is_me, r.name, r.username, r.show_name, r.avatar, r.location, r.disciplines, r.dist_mi, r.no_origin,
         r.vouches, r.contribs,
         case when r.is_me then coalesce(r.st, '{}'::jsonb) || jsonb_build_object('standing', coalesce((select sd.sd from standing sd), '{}'::jsonb))
              else r.st end
    from rows0 r
   where r.is_me or r.uid in (select kp.uid from keep kp)
   order by r.is_me desc, coalesce((r.st -> 'all' ->> 'logged')::integer, 0) desc, r.uid;
end $function$;

-- leaderboard_top_climbs(p_scope text, p_area_id text, p_disc text, p_radius_mi integer) · may call: authenticated, service_role
CREATE OR REPLACE FUNCTION public.leaderboard_top_climbs(p_scope text, p_area_id text DEFAULT NULL::text, p_disc text DEFAULT 'all'::text, p_radius_mi integer DEFAULT 120)
 RETURNS TABLE(route jsonb, area_name text, climbers integer, avg_stars numeric)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
#variable_conflict use_column
declare
  me uuid := auth.uid();
  r double precision := least(greatest(coalesce(p_radius_mi, 120), 10), 500);
  o_lat double precision; o_lng double precision;
  a_path ltree;
begin
  if me is null then raise exception 'sign in to see rankings'; end if;
  if p_scope = 'near' then
    select z.lat, z.lng into o_lat, o_lng
      from profile_zips pz join zip_centroids z on z.zip = pz.zip where pz.user_id = me;
    if o_lat is null then return; end if;
  end if;
  if p_scope = 'area' then
    select a.path into a_path from areas a where a.id = p_area_id;
    if a_path is null then raise exception 'unknown area %', p_area_id; end if;
  end if;
  return query
  -- The whole route row, so the client can open it with dbRouteToCamel like every other DB list.
  select to_jsonb(ro), ra.name,
         count(distinct l.user_id)::integer, round(avg(l.stars)::numeric, 1)
    from climb_logs l
    join profiles p on p.id = l.user_id
    join routes ro on ro.id = l.route_id
    join areas ra on ra.id = ro.area_id
   where l.trip_report_visibility = 'public'
     and coalesce(p.show_on_ranks, true)
     and not profile_owner_blocked_me(l.user_id)
     and not exists (select 1 from blocked_users b where b.blocker = me and b.blocked = l.user_id)
     and not exists (select 1 from climb_log_confirmations c
                      where c.log_id = l.id and c.verdict = 'denied' and c.partner_id = any(l.partners))
     and (p_scope <> 'area' or ra.path <@ a_path)
     and (p_scope <> 'friends' or l.user_id = me
          or exists (select 1 from connections c where c.status = 'accepted'
                      and ((c.requester = me and c.addressee = l.user_id) or (c.addressee = me and c.requester = l.user_id))))
     and (p_scope <> 'near' or (ro.lat is not null and 3958.8 * 2 * asin(sqrt(
            power(sin(radians(ro.lat - o_lat) / 2), 2)
          + cos(radians(o_lat)) * cos(radians(ro.lat)) * power(sin(radians(ro.lng - o_lng) / 2), 2))) <= r))
     and (coalesce(p_disc, 'all') = 'all'
          or (p_disc = 'rock' and ro.discipline in ('rock', 'sport', 'trad'))
          or (p_disc = 'trad' and ro.discipline in ('rock', 'trad'))
          or ro.discipline = p_disc)
   group by ro.id, ra.name
   order by 3 desc, 4 desc nulls last, ro.name
   limit 40;
end $function$;

-- log_connection_event() · may call: anon, authenticated, public, service_role
CREATE OR REPLACE FUNCTION public.log_connection_event()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
begin
  -- An expired request cleared by guard_connection_request_rules() is nobody's withdrawal or decline;
  -- logging it would start a cooldown against the very request that cleared it.
  if coalesce(current_setting('app.expiring_request', true), '') = 'on' then return null; end if;
  if tg_op = 'INSERT' then
    insert into connection_events (requester, addressee, kind) values (new.requester, new.addressee, 'requested');
  elsif tg_op = 'UPDATE' and new.status = 'declined' and old.status is distinct from 'declined' then
    insert into connection_events (requester, addressee, kind) values (new.requester, new.addressee, 'declined');
  elsif tg_op = 'DELETE' and old.status in ('pending', 'declined')
        -- Deleting an ACCOUNT cascades its requests away. Logging those would reference the user
        -- being deleted and make the whole account delete fail (it did: the cleanup of
        -- probe-friend-request-lifecycle caught it). A cooldown about someone who is gone means nothing.
        and exists (select 1 from auth.users where id = old.requester)
        and exists (select 1 from auth.users where id = old.addressee) then
    -- Withdrawn by the one who asked; dismissed by the one asked (that is a decline, quietly).
    insert into connection_events (requester, addressee, kind)
    values (old.requester, old.addressee, case when auth.uid() = old.addressee then 'declined' else 'withdrawn' end);
  end if;
  return null;
end;
$function$;

-- log_tag_eligible(author uuid) · may call: authenticated, service_role
CREATE OR REPLACE FUNCTION public.log_tag_eligible(author uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select auth.uid() is not null
     and author <> auth.uid()
     and (exists (select 1 from connections c where c.status = 'accepted'
                   and ((c.requester = auth.uid() and c.addressee = author)
                     or (c.addressee = auth.uid() and c.requester = author)))
          or exists (select 1 from crew_members a join crew_members b on b.crew_id = a.crew_id
                      where a.user_id = auth.uid() and a.status = 'confirmed'
                        and b.user_id = author and b.status = 'confirmed'))
     and not exists (select 1 from blocked_users b
                      where (b.blocker = auth.uid() and b.blocked = author)
                         or (b.blocker = author and b.blocked = auth.uid()));
$function$;

-- log_tags_for_me() · may call: authenticated, service_role
CREATE OR REPLACE FUNCTION public.log_tags_for_me()
 RETURNS TABLE(log_id uuid, author_id uuid, author_name text, author_username text, author_avatar text, route_id text, route_name text, route_grade text, date_climbed date, tick_type text, verdict text)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select l.id, l.user_id, p.public_name, p.username, p.avatar, l.route_id, ro.name, ro.grade,
         l.date_climbed, l.tick_type, c.verdict
    from climb_logs l
    join profiles p on p.id = l.user_id
    left join routes ro on ro.id = l.route_id
    left join climb_log_confirmations c on c.log_id = l.id and c.partner_id = auth.uid()
   where auth.uid() is not null
     and auth.uid() = any(l.partners)
     and log_tag_eligible(l.user_id)
   order by (c.verdict is null) desc, l.date_climbed desc nulls last, l.id
   limit 50;
$function$;

-- log_track_backs_climb(p_track jsonb, p_date date, p_lat double precision, p_lng double precision) · may call: anon, authenticated, public, service_role
CREATE OR REPLACE FUNCTION public.log_track_backs_climb(p_track jsonb, p_date date, p_lat double precision, p_lng double precision)
 RETURNS boolean
 LANGUAGE plpgsql
 IMMUTABLE
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  pts jsonb;
  started text;
  nearest double precision;
  n int;
  timed int;
  backwards int;
  dur double precision;
  fastest double precision;
begin
  if p_track is null or p_date is null or p_lat is null or p_lng is null then return false; end if;
  if jsonb_typeof(p_track) <> 'object' then return false; end if;   -- a bare array carries no times
  pts := p_track -> 'pts';
  started := p_track ->> 'startedAt';
  if pts is null or jsonb_typeof(pts) <> 'array' or started is null then return false; end if;
  n := jsonb_array_length(pts);
  if n < 20 then return false; end if;
  begin
    if abs(((started::timestamptz) at time zone 'utc')::date - p_date) > 1 then return false; end if;
  exception when others then
    return false;
  end;

  with p as (
    select ord, (e ->> 0)::float8 as lat, (e ->> 1)::float8 as lng,
           case when jsonb_typeof(e -> 3) = 'number' then (e ->> 3)::float8 end as t
      from jsonb_array_elements(pts) with ordinality as x(e, ord)
     where jsonb_typeof(e) = 'array' and jsonb_typeof(e -> 0) = 'number' and jsonb_typeof(e -> 1) = 'number'
  ), seg as (
    select p.*, lag(lat) over w as plat, lag(lng) over w as plng, lag(t) over w as pt
      from p window w as (order by ord)
  )
  select count(*) filter (where t is not null),
         count(*) filter (where t is not null and pt is not null and t < pt),
         max(t) - min(t),
         max(case when t is not null and pt is not null and t - pt >= 1 then
               6371 * 2 * asin(least(1, sqrt(power(sin(radians(lat - plat) / 2), 2)
                 + cos(radians(plat)) * cos(radians(lat)) * power(sin(radians(lng - plng) / 2), 2))))
               / ((t - pt) / 3600.0) end),
         min(6371 * 2 * asin(least(1, sqrt(power(sin(radians(lat - p_lat) / 2), 2)
                 + cos(radians(p_lat)) * cos(radians(lat)) * power(sin(radians(lng - p_lng) / 2), 2)))))
    into timed, backwards, dur, fastest, nearest
    from seg;

  if timed < n * 0.9 or backwards > 0 then return false; end if;       -- a recording has times, in order
  if dur is null or dur < 1200 or dur > 4 * 86400 then return false; end if;
  if fastest is not null and fastest > 60 then return false; end if;   -- km/h: faster than any party moves
  return nearest is not null and nearest <= 5;
end $function$;

-- match_objectives_of_users(p_ids uuid[]) · may call: authenticated, service_role
CREATE OR REPLACE FUNCTION public.match_objectives_of_users(p_ids uuid[])
 RETURNS TABLE(user_id uuid, route_id text)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
begin
  if auth.uid() is null then raise exception 'sign in to see objectives'; end if;
  if coalesce(array_length(p_ids, 1), 0) > 200 then raise exception 'too many climbers'; end if;
  return query
    select o.user_id, o.route_id
    from objectives o
    join routes rt on rt.id = o.route_id
    join areas a on a.id = rt.area_id
    join profiles p on p.id = o.user_id
    where o.user_id = any(p_ids)
      and private.objective_live(o.user_id, o.route_id, coalesce(o.revived_at, o.created_at))
      and (rt.discipline not in ('trad','sport','toprope','aid','bouldering') or a.area_type = 'peak')
      and (p.id = auth.uid() or (p.discoverable = true and not profile_owner_blocked_me(p.id)))
    order by o.user_id, o.created_at desc;
end;
$function$;

-- moderate_content(p_kind text, p_id text, p_action text, p_report uuid, p_note text) · may call: authenticated, service_role
CREATE OR REPLACE FUNCTION public.moderate_content(p_kind text, p_id text, p_action text, p_report uuid DEFAULT NULL::uuid, p_note text DEFAULT NULL::text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  uid     uuid := auth.uid();
  v_owner uuid;
begin
  if not is_admin(uid) then
    raise exception 'only ClimbMatch Safety can take content down' using errcode = '42501';
  end if;
  if p_action not in ('remove', 'hold', 'restore') then
    raise exception 'unknown action: %', p_action;
  end if;

  if p_kind = 'profile' then
    if p_action <> 'remove' then
      raise exception 'a profile cannot be held or restored here — removing clears its bio and photos';
    end if;
    update profiles set bio = null, avatar = null, photos = '{}' where id::text = p_id returning id into v_owner;
  else
    v_owner := _set_content_moderation(p_kind, p_id,
                 case p_action when 'remove' then 'removed' when 'hold' then 'held' else 'visible' end);
  end if;
  if v_owner is null then
    raise exception 'no such content (it may have been deleted by its author)' using errcode = 'P0002';
  end if;

  insert into moderation_actions (actor, action, target_kind, target_id, target_owner, report_id, note)
  values (uid, p_action, p_kind, p_id, v_owner, p_report, nullif(btrim(coalesce(p_note, '')), ''));

  -- Every open report about this item is answered by the same decision, not just the one tapped.
  update user_reports
     set status = case when p_action = 'restore' then 'dismissed' else 'actioned' end,
         reviewed_by = uid, reviewed_at = now()
   where status in ('open', 'reviewing')
     and ((target_kind = p_kind and target_id = p_id) or id = p_report);
end;
$function$;

-- months_ok(m smallint[]) · may call: anon, authenticated, public, service_role
CREATE OR REPLACE FUNCTION public.months_ok(m smallint[])
 RETURNS boolean
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select m is null or (
    cardinality(m) between 1 and 12
    and m <@ array[1,2,3,4,5,6,7,8,9,10,11,12]::smallint[]
    and cardinality(m) = (select count(distinct x) from unnest(m) x)
  );
$function$;

-- mutual_connections(others uuid[]) · may call: authenticated, service_role
CREATE OR REPLACE FUNCTION public.mutual_connections(others uuid[])
 RETURNS TABLE(other_id uuid, mutual_id uuid)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  with mine as (
    -- The caller's own accepted edges, mapped to the OTHER party each time.
    select case when requester = auth.uid() then addressee else requester end as fid
    from connections
    where status = 'accepted'
      and (requester = auth.uid() or addressee = auth.uid())
  ),
  theirs as (
    select o.id as oid,
           case when c.requester = o.id then c.addressee else c.requester end as fid
    from unnest(others) as o(id)
    join connections c
      on c.status = 'accepted'
     and (c.requester = o.id or c.addressee = o.id)
  )
  select t.oid, t.fid
  from theirs t
  join mine m on m.fid = t.fid
  -- An INNER join, so a profile row that does not exist drops the pair rather than exposing it.
  join profiles pm on pm.id = t.fid
  join profiles po on po.id = t.oid
  where auth.uid() is not null
    -- A signed-out caller has no friends, so `mine` is empty and the join returns nothing
    -- anyway; this says so explicitly rather than relying on that.
    and t.fid <> auth.uid()
    and t.fid <> t.oid
    -- THE BLOCK, at both ends: the profile being OPENED (0182) and the person being NAMED (here).
    and not profile_owner_blocked_me(t.oid)
    and not profile_owner_blocked_me(t.fid)
    and coalesce(array_length(others, 1), 0) <= 64
    -- The visibility switch, at both ends (0184).
    and pm.mutuals_visible
    and po.mutuals_visible;
$function$;

-- my_done_objectives() · may call: authenticated, service_role
CREATE OR REPLACE FUNCTION public.my_done_objectives()
 RETURNS SETOF text
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select o.route_id from objectives o
   where auth.uid() is not null and o.user_id = auth.uid()
     and not private.objective_live(o.user_id, o.route_id, coalesce(o.revived_at, o.created_at));
$function$;

-- my_profile() · may call: authenticated, service_role
CREATE OR REPLACE FUNCTION public.my_profile()
 RETURNS SETOF profiles
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select * from public.profiles where id = auth.uid();
$function$;

-- my_trip_recaps() · may call: authenticated, service_role
CREATE OR REPLACE FUNCTION public.my_trip_recaps()
 RETURNS TABLE(crew_id uuid, trip_date date, place text)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  with mine as (
    -- still on the crew
    select c.id, case when c.agreed_date ~ '^\d{4}-\d{2}-\d{2}$' then c.agreed_date::date end as d
      from public.crew_members m
      join public.crews c on c.id = m.crew_id
     where m.user_id = auth.uid() and m.status = 'confirmed'
    union
    -- came off it once its day had begun (0526)
    select c.id, x.agreed_date
      from public.crew_departures x
      join public.crews c on c.id = x.crew_id
     where x.user_id = auth.uid() and c.agreed_date = to_char(x.agreed_date, 'YYYY-MM-DD')
  )
  select c.id, mine.d, coalesce(r.name, a.name)
    from mine
    join public.crews c on c.id = mine.id
    left join public.routes r on r.id = c.route_id
    left join public.areas a on a.id = c.area_id
   where auth.uid() is not null
     and mine.d between current_date - 16 and current_date + 1   -- the cheap test first; the crew-local window decides
     and public.crew_trip_open(c.id, mine.d)
     and public.crew_trip_was_on(c.id, auth.uid(), mine.d)
     and public.crew_trip_has_others(c.id, auth.uid(), mine.d)
   order by mine.d desc
   limit 50;
$function$;

-- my_trip_reports_about_me() · may call: authenticated, service_role
CREATE OR REPLACE FUNCTION public.my_trip_reports_about_me()
 RETURNS TABLE(id uuid, crew_id uuid, reporter_id uuid, trip_date date, outcome text, updated_at timestamp with time zone, reply text, note text)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select r.id, r.trip_crew, r.reporter_id, r.trip_date, r.outcome, r.updated_at, y.reply, y.note
    from public.crew_trip_reports r
    left join lateral (select * from public.crew_trip_reply_for(r)) y on true
   where auth.uid() is not null and r.about_id = auth.uid() and public.crew_trip_report_revealed(r)
   order by r.trip_date desc, r.updated_at desc
   limit 200;
$function$;

-- my_unused_photos(p_keys text[]) · may call: authenticated, service_role
CREATE OR REPLACE FUNCTION public.my_unused_photos(p_keys text[])
 RETURNS SETOF text
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select k
    from (select distinct unnest(p_keys[1:100]) as k) named
   where auth.uid() is not null
     and k like auth.uid()::text || '/%'
     and k ~ '^[A-Za-z0-9/_.-]+$'
     and not exists (select 1 from profiles p where p.id = auth.uid()
                      and (strpos(coalesce(p.avatar, ''), k) > 0 or strpos(array_to_string(p.photos, ' '), k) > 0))
     and not exists (select 1 from climb_logs l where l.user_id = auth.uid() and strpos(coalesce(l.photos::text, ''), k) > 0)
     and not exists (select 1 from group_posts g where g.author = auth.uid() and strpos(g.photos::text, k) > 0)
     and not exists (select 1 from groups g where strpos(coalesce(g.avatar_url, ''), k) > 0 or strpos(coalesce(g.cover_url, ''), k) > 0)
     and not exists (select 1 from topos t where t.created_by = auth.uid() and t.storage_path = k)
     and not exists (select 1 from contributions c where c.contributor = auth.uid()::text and c.kind = 'photo' and strpos(coalesce(c.value::text, ''), k) > 0)
     and not exists (select 1 from messages m where m.sender_id = auth.uid() and m.image_url like 'https://%' and strpos(m.image_url, k) > 0)
     and not exists (select 1 from crews_messages m where m.user_id = auth.uid() and m.image_url like 'https://%' and strpos(m.image_url, k) > 0)
     and not exists (select 1 from user_reports r where strpos(coalesce(r.snapshot_media::text, ''), k) > 0);
$function$;

-- objective_counts(p_route_ids text[]) · may call: anon, authenticated, service_role
CREATE OR REPLACE FUNCTION public.objective_counts(p_route_ids text[])
 RETURNS TABLE(route_id text, n integer)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
begin
  if coalesce(array_length(p_route_ids, 1), 0) > 500 then raise exception 'too many climbs'; end if;
  return query
    select o.route_id, count(*)::integer
      from objectives o
     where o.route_id = any(p_route_ids)
       and private.objective_live(o.user_id, o.route_id, coalesce(o.revived_at, o.created_at))
     group by o.route_id;
end;
$function$;

-- objective_private_logs(p_days integer) · may call: anon, authenticated, service_role
CREATE OR REPLACE FUNCTION public.objective_private_logs(p_days integer DEFAULT 30)
 RETURNS TABLE(id uuid, route_id text, date_climbed date, tick_type text, created_at timestamp with time zone)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select private.opaque_log_id(l.id), l.route_id, l.date_climbed, l.tick_type, l.created_at
    from climb_logs l
   where auth.uid() is not null
     and l.route_id in (select o.route_id from objectives o where o.user_id = auth.uid() and private.objective_live(o.user_id, o.route_id, coalesce(o.revived_at, o.created_at)))
     and l.user_id <> auth.uid()
     and l.date_climbed >= current_date - least(greatest(coalesce(p_days, 30), 1), 90)
     and l.trip_report_visibility is distinct from 'public'
     and l.moderation = 'visible'
     and not (l.trip_report_visibility = 'friends' and is_my_friend(l.user_id))
     and not (l.trip_report_visibility = 'crew' and l.crew_id in (
           select cm.crew_id from crew_members cm where cm.user_id = auth.uid() and cm.status = 'confirmed'))
     and not exists (select 1 from blocked_users b
                      where (b.blocker = l.user_id and b.blocked = auth.uid())
                         or (b.blocker = auth.uid() and b.blocked = l.user_id))
   order by l.date_climbed desc, l.created_at desc
   limit 40;
$function$;

-- objectives_of_user(p_user uuid) · may call: authenticated, service_role
CREATE OR REPLACE FUNCTION public.objectives_of_user(p_user uuid)
 RETURNS TABLE(route_id text, created_at timestamp with time zone)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select o.route_id, o.created_at
    from objectives o
    join profiles p on p.id = o.user_id
   where o.user_id = p_user
     and (p_user = auth.uid()
          or (not profile_owner_blocked_me(p.id)
              and (p.discoverable = true or (auth.uid() is not null and is_my_friend(p.id)))
              and private.objective_live(o.user_id, o.route_id, coalesce(o.revived_at, o.created_at))))
   order by o.created_at desc;
$function$;

-- partner_area_counts(p_area_ids text[]) · may call: authenticated, service_role
CREATE OR REPLACE FUNCTION public.partner_area_counts(p_area_ids text[])
 RETURNS TABLE(area_id text, listed_count integer)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
begin
  if auth.uid() is null then raise exception 'sign in to see who is listed'; end if;
  if coalesce(array_length(p_area_ids, 1), 0) > 50 then raise exception 'too many areas'; end if;
  return query
    select t.aid, (
      select count(distinct pa.user_id)::integer
      from partner_areas pa
      join areas la on la.id = pa.area_id
      join profiles p on p.id = pa.user_id
      where pa.user_id <> auth.uid()
        and (la.path <@ ta.path or (la.path @> ta.path and la.area_type <> 'state'))
        and p.discoverable = true and not profile_owner_blocked_me(p.id)
        and not exists (select 1 from blocked_users b where b.blocker = auth.uid() and b.blocked = p.id))
    from unnest(p_area_ids) as t(aid)
    join areas ta on ta.id = t.aid;
end;
$function$;

-- partner_areas_of_users(p_ids uuid[]) · may call: authenticated, service_role
CREATE OR REPLACE FUNCTION public.partner_areas_of_users(p_ids uuid[])
 RETURNS TABLE(user_id uuid, area_id text, area_name text, area_type text, area_path text, disciplines text[], free_from date, free_to date, note text)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
begin
  if auth.uid() is null then raise exception 'sign in to see partner listings'; end if;
  if coalesce(array_length(p_ids, 1), 0) > 200 then raise exception 'too many climbers'; end if;
  return query
    select pa.user_id, pa.area_id, la.name, la.area_type, la.path::text, pa.disciplines,
           case when pa.free_to is not null and pa.free_to >= current_date - 1 then pa.free_from end,
           case when pa.free_to is not null and pa.free_to >= current_date - 1 then pa.free_to end,
           pa.note
    from partner_areas pa
    join areas la on la.id = pa.area_id
    join profiles p on p.id = pa.user_id
    where pa.user_id = any(p_ids)
      and (p.id = auth.uid() or (p.discoverable = true and not profile_owner_blocked_me(p.id)))
    order by pa.user_id, nlevel(la.path) desc, pa.area_id;
end;
$function$;

-- partner_areas_validate() · may call: service_role
CREATE OR REPLACE FUNCTION public.partner_areas_validate()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare t text; n integer;
begin
  select a.area_type into t from areas a where a.id = new.area_id;
  if t is null then raise exception 'unknown area'; end if;
  if t in ('world', 'country', 'state') then
    raise exception 'a whole state, province or country is too broad — list yourself at a region, range, canyon, crag or peak inside it';
  end if;
  select count(*) into n from partner_areas pa where pa.user_id = new.user_id and pa.area_id <> new.area_id;
  if n >= 30 then raise exception 'at most 30 listed areas'; end if;
  if new.note is not null and screening_match(new.note) is not null then
    raise exception 'that note can''t be posted — please reword it';
  end if;
  new.updated_at := now();
  return new;
end $function$;

-- partner_browse_ids(p_limit integer) · may call: authenticated, service_role
CREATE OR REPLACE FUNCTION public.partner_browse_ids(p_limit integer DEFAULT 24)
 RETURNS SETOF uuid
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
begin
  if auth.uid() is null then raise exception 'sign in to search for partners'; end if;
  return query
    select p.id from profiles p
     where p.discoverable = true and p.id <> auth.uid()
       and not profile_owner_blocked_me(p.id)
       and private.is_active_user(p.id)
     order by p.id
     limit least(greatest(coalesce(p_limit, 24), 1), 50);
end;
$function$;

-- partner_counts(p_ids uuid[]) · may call: authenticated, service_role
CREATE OR REPLACE FUNCTION public.partner_counts(p_ids uuid[])
 RETURNS TABLE(id uuid, climbs integer, vouches integer)
 LANGUAGE sql
 STABLE
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select p.id,
         (select count(*)::integer from climb_logs l
           where l.user_id = p.id
             and l.stars is not null and l.tick_type is distinct from 'Conditions'),
         private.vouch_count(p.id)
    from public.profiles p
   where p.id = any(p_ids[1:200]);
$function$;

-- partner_signals(p_ids uuid[]) · may call: authenticated, service_role
CREATE OR REPLACE FUNCTION public.partner_signals(p_ids uuid[])
 RETURNS TABLE(id uuid, level text, climbing_since smallint)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select p.id, p.level, p.climbing_since
    from public.profiles p
   where p.id = any(p_ids)
   limit 200;
$function$;

-- partners_by_objective(p_route_ids text[], p_area_id text, p_lat double precision, p_lng double precision, p_radius_mi integer, p_limit integer) · may call: authenticated, service_role
CREATE OR REPLACE FUNCTION public.partners_by_objective(p_route_ids text[] DEFAULT NULL::text[], p_area_id text DEFAULT NULL::text, p_lat double precision DEFAULT NULL::double precision, p_lng double precision DEFAULT NULL::double precision, p_radius_mi integer DEFAULT NULL::integer, p_limit integer DEFAULT 50)
 RETURNS TABLE(id uuid, name text, username text, avatar text, bio text, location text, disciplines jsonb, sport_grade text, trad_grade text, boulder_grade text, show_name boolean, resume_public boolean, availability text[], avail_week text[], hiking_speed_ft_hr integer, dist_mi integer, shared_route_ids text[], shared_count integer, listed boolean, listing_note text, free_from date, free_to date, saved boolean)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  n integer := least(greatest(coalesce(p_limit, 50), 1), 50);
  r double precision := least(greatest(coalesce(p_radius_mi, 50), 10), 500);
  apath ltree;
begin
  if auth.uid() is null then raise exception 'sign in to search for partners'; end if;
  if p_route_ids is null and p_area_id is null then raise exception 'a route or an area is required'; end if;
  if coalesce(array_length(p_route_ids, 1), 0) > 500 then raise exception 'too many routes'; end if;
  if p_area_id is not null then
    select a.path into apath from areas a where a.id = p_area_id;
    if apath is null then raise exception 'unknown area'; end if;
  end if;
  if (p_lat is null) <> (p_lng is null)
     or (p_lat is not null and (p_lat not between -90 and 90 or p_lng not between -180 and 180)) then
    raise exception 'a valid origin is required';
  end if;
  return query
    with src as (
      select o.user_id, o.route_id, o.created_at, false as is_listed, null::text as note, null::date as ff, null::date as ft
      from objectives o
      where private.objective_live(o.user_id, o.route_id, coalesce(o.revived_at, o.created_at))
      union all
      select l.user_id, l.route_id, l.created_at, true, l.note,
             case when l.free_to is not null and l.free_to >= current_date - 1 then l.free_from end,
             case when l.free_to is not null and l.free_to >= current_date - 1 then l.free_to end
      from route_partner_listings l
    ), u as (
      -- one row per (climber, route): a route both saved and listed counts once, as listed
      select s.user_id, s.route_id, max(s.created_at) as at, bool_or(s.is_listed) as is_listed, bool_or(not s.is_listed) as is_saved,
             max(s.note) as note, max(s.ff) as ff, max(s.ft) as ft
      from src s
      join routes rt on rt.id = s.route_id
      join areas a on a.id = rt.area_id
      where s.user_id <> auth.uid()
        and (p_route_ids is null or s.route_id = any(p_route_ids))
        and (rt.discipline not in ('trad','sport','toprope','aid','bouldering') or a.area_type = 'peak')
        and (apath is null or a.path <@ apath)
      group by s.user_id, s.route_id
    ), m as (
      select u.user_id, array_agg(u.route_id order by u.is_listed desc, u.at desc) as ids, count(*)::integer as cnt,
             bool_or(u.is_listed) as is_listed, bool_or(u.is_saved) as is_saved,
             (array_agg(u.note order by u.at desc) filter (where u.is_listed))[1] as note,
             (array_agg(u.ff order by u.at desc) filter (where u.is_listed))[1] as ff,
             (array_agg(u.ft order by u.at desc) filter (where u.is_listed))[1] as ft
      from u
      group by u.user_id
    ), d as (
      select p.*, m.ids, m.cnt, m.is_listed, m.is_saved, m.note as l_note, m.ff, m.ft,
             case when p_lat is null or (round(z.lat::numeric, 1))::double precision is null then null else 3958.8 * 2 * asin(sqrt(
                 power(sin(radians((round(z.lat::numeric, 1))::double precision - p_lat) / 2), 2)
               + cos(radians(p_lat)) * cos(radians((round(z.lat::numeric, 1))::double precision)) * power(sin(radians((round(z.lng::numeric, 1))::double precision - p_lng) / 2), 2))) end as miles
      from m
      join profiles p on p.id = m.user_id
      left join profile_zips pz on pz.user_id = p.id
      left join zip_centroids z on z.zip = pz.zip
      where p.discoverable = true and not profile_owner_blocked_me(p.id)
        and private.is_active_user(p.id)
    )
    select d.id, d.public_name, d.username, d.avatar, d.bio, d.location, d.disciplines,
           d.sport_grade, d.trad_grade, d.boulder_grade, d.show_name, d.resume_public,
           d.availability, d.avail_week, d.hiking_speed_ft_hr,
           case when d.miles is null then null else (greatest(1, ceil(d.miles / 5.0)) * 5)::integer end,
           d.ids[1:20], d.cnt, d.is_listed, d.l_note, d.ff, d.ft, d.is_saved
    from d
    where p_lat is null or (d.miles is not null and d.miles <= r)
    order by d.is_listed desc, d.cnt desc, d.miles nulls last, d.id
    limit n;
end;
$function$;

-- partners_for_my_areas(p_lat double precision, p_lng double precision, p_radius_mi integer, p_limit integer) · may call: authenticated, service_role
CREATE OR REPLACE FUNCTION public.partners_for_my_areas(p_lat double precision DEFAULT NULL::double precision, p_lng double precision DEFAULT NULL::double precision, p_radius_mi integer DEFAULT NULL::integer, p_limit integer DEFAULT 50)
 RETURNS TABLE(id uuid, name text, username text, avatar text, bio text, location text, disciplines jsonb, sport_grade text, trad_grade text, boulder_grade text, show_name boolean, resume_public boolean, availability text[], avail_week text[], hiking_speed_ft_hr integer, dist_mi integer, listed_area_ids text[], listed_area_names text[], listed_area_paths text[], listed_disciplines text[], free_from date, free_to date, listed_above boolean, shared_count integer, via_area_names text[])
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  n integer := least(greatest(coalesce(p_limit, 50), 1), 50);
  r double precision := least(greatest(coalesce(p_radius_mi, 50), 10), 500);
begin
  if auth.uid() is null then raise exception 'sign in to search for partners'; end if;
  if (p_lat is null) <> (p_lng is null)
     or (p_lat is not null and (p_lat not between -90 and 90 or p_lng not between -180 and 180)) then
    raise exception 'a valid origin is required';
  end if;
  return query
    with my as (
      select la.id as area_id, la.name as area_name, la.path as area_path
      from partner_areas pa join areas la on la.id = pa.area_id where pa.user_id = auth.uid()
    ), lr as (
      select pa.user_id, pa.area_id, la.name as area_name, la.path as area_path, pa.disciplines as discs,
             case when pa.free_to is not null and pa.free_to >= current_date - 1 then pa.free_from end as ff,
             case when pa.free_to is not null and pa.free_to >= current_date - 1 then pa.free_to end as ft,
             (la.path @> my.area_path and la.path <> my.area_path) as above_t,
             my.area_name as via_name
      from partner_areas pa
      join areas la on la.id = pa.area_id
      join my on (la.path <@ my.area_path or (la.path @> my.area_path and la.area_type <> 'state'))
      where pa.user_id <> auth.uid()
    ), m as (
      select lr.user_id,
             (select array_agg(q.area_id order by nlevel(q.area_path) desc, q.area_id) from (select distinct lr2.area_id, lr2.area_path from lr lr2 where lr2.user_id = lr.user_id) q) as ids,
             (select array_agg(q.area_name order by nlevel(q.area_path) desc, q.area_id) from (select distinct lr2.area_id, lr2.area_name, lr2.area_path from lr lr2 where lr2.user_id = lr.user_id) q) as names,
             (select array_agg(q.area_path::text order by nlevel(q.area_path) desc, q.area_id) from (select distinct lr2.area_id, lr2.area_path from lr lr2 where lr2.user_id = lr.user_id) q) as paths,
             (select array_agg(distinct x order by x) from lr lr2, unnest(lr2.discs) x where lr2.user_id = lr.user_id) as discs,
             (array_agg(lr.ff order by (lr.ft >= current_date) desc nulls last, lr.ff nulls last))[1] as ff,
             (array_agg(lr.ft order by (lr.ft >= current_date) desc nulls last, lr.ff nulls last))[1] as ft,
             bool_and(lr.above_t) as above_t,
             count(distinct lr.area_id)::integer as cnt,
             array_agg(distinct lr.via_name) as via
      from lr group by lr.user_id
    ), d as (
      select p.*, m.ids, m.names, m.paths, m.discs, m.ff, m.ft, m.above_t, m.cnt, m.via,
             case when p_lat is null or (round(z.lat::numeric, 1))::double precision is null then null else 3958.8 * 2 * asin(sqrt(
                 power(sin(radians((round(z.lat::numeric, 1))::double precision - p_lat) / 2), 2)
               + cos(radians(p_lat)) * cos(radians((round(z.lat::numeric, 1))::double precision)) * power(sin(radians((round(z.lng::numeric, 1))::double precision - p_lng) / 2), 2))) end as miles
      from m
      join profiles p on p.id = m.user_id
      left join profile_zips pz on pz.user_id = p.id
      left join zip_centroids z on z.zip = pz.zip
      where p.discoverable = true and not profile_owner_blocked_me(p.id)
        and private.is_active_user(p.id)
    )
    select d.id, d.public_name, d.username, d.avatar, d.bio, d.location, d.disciplines,
           d.sport_grade, d.trad_grade, d.boulder_grade, d.show_name, d.resume_public,
           d.availability, d.avail_week, d.hiking_speed_ft_hr,
           case when d.miles is null then null else (greatest(1, ceil(d.miles / 5.0)) * 5)::integer end,
           d.ids[1:10], d.names[1:10], d.paths[1:10], coalesce(d.discs, '{}'::text[]), d.ff, d.ft, d.above_t,
           d.cnt, d.via[1:10]
    from d
    where p_lat is null or (d.miles is not null and d.miles <= r)
    order by d.cnt desc, d.above_t asc, d.miles nulls last, d.id
    limit n;
end;
$function$;

-- partners_in_area(p_area_id text, p_lat double precision, p_lng double precision, p_radius_mi integer, p_limit integer) · may call: authenticated, service_role
CREATE OR REPLACE FUNCTION public.partners_in_area(p_area_id text, p_lat double precision DEFAULT NULL::double precision, p_lng double precision DEFAULT NULL::double precision, p_radius_mi integer DEFAULT NULL::integer, p_limit integer DEFAULT 50)
 RETURNS TABLE(id uuid, name text, username text, avatar text, bio text, location text, disciplines jsonb, sport_grade text, trad_grade text, boulder_grade text, show_name boolean, resume_public boolean, availability text[], avail_week text[], hiking_speed_ft_hr integer, dist_mi integer, listed_area_ids text[], listed_area_names text[], listed_area_paths text[], listed_disciplines text[], free_from date, free_to date, listed_above boolean)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  n integer := least(greatest(coalesce(p_limit, 50), 1), 50);
  r double precision := least(greatest(coalesce(p_radius_mi, 50), 10), 500);
  tp ltree;
begin
  if auth.uid() is null then raise exception 'sign in to search for partners'; end if;
  select a.path into tp from areas a where a.id = p_area_id;
  if tp is null then raise exception 'unknown area'; end if;
  if (p_lat is null) <> (p_lng is null)
     or (p_lat is not null and (p_lat not between -90 and 90 or p_lng not between -180 and 180)) then
    raise exception 'a valid origin is required';
  end if;
  return query
    with lr as (
      select pa.user_id, pa.area_id, la.name as area_name, la.path as area_path, pa.disciplines as discs,
             case when pa.free_to is not null and pa.free_to >= current_date - 1 then pa.free_from end as ff,
             case when pa.free_to is not null and pa.free_to >= current_date - 1 then pa.free_to end as ft,
             (la.path @> tp and la.path <> tp) as above_t
      from partner_areas pa join areas la on la.id = pa.area_id
      where pa.user_id <> auth.uid() and (la.path <@ tp or (la.path @> tp and la.area_type <> 'state'))
    ), m as (
      select lr.user_id,
             array_agg(lr.area_id order by nlevel(lr.area_path) desc, lr.area_id) as ids,
             array_agg(lr.area_name order by nlevel(lr.area_path) desc, lr.area_id) as names,
             array_agg(lr.area_path::text order by nlevel(lr.area_path) desc, lr.area_id) as paths,
             (select array_agg(distinct x order by x) from lr lr2, unnest(lr2.discs) x where lr2.user_id = lr.user_id) as discs,
             (array_agg(lr.ff order by (lr.ft >= current_date) desc nulls last, lr.ff nulls last))[1] as ff,
             (array_agg(lr.ft order by (lr.ft >= current_date) desc nulls last, lr.ff nulls last))[1] as ft,
             bool_and(lr.above_t) as above_t
      from lr group by lr.user_id
    ), d as (
      select p.*, m.ids, m.names, m.paths, m.discs, m.ff, m.ft, m.above_t,
             case when p_lat is null or (round(z.lat::numeric, 1))::double precision is null then null else 3958.8 * 2 * asin(sqrt(
                 power(sin(radians((round(z.lat::numeric, 1))::double precision - p_lat) / 2), 2)
               + cos(radians(p_lat)) * cos(radians((round(z.lat::numeric, 1))::double precision)) * power(sin(radians((round(z.lng::numeric, 1))::double precision - p_lng) / 2), 2))) end as miles
      from m
      join profiles p on p.id = m.user_id
      left join profile_zips pz on pz.user_id = p.id
      left join zip_centroids z on z.zip = pz.zip
      where p.discoverable = true and not profile_owner_blocked_me(p.id)
        and private.is_active_user(p.id)
    )
    select d.id, d.public_name, d.username, d.avatar, d.bio, d.location, d.disciplines,
           d.sport_grade, d.trad_grade, d.boulder_grade, d.show_name, d.resume_public,
           d.availability, d.avail_week, d.hiking_speed_ft_hr,
           case when d.miles is null then null else (greatest(1, ceil(d.miles / 5.0)) * 5)::integer end,
           d.ids[1:10], d.names[1:10], d.paths[1:10], coalesce(d.discs, '{}'::text[]), d.ff, d.ft, d.above_t
    from d
    where p_lat is null or (d.miles is not null and d.miles <= r)
    order by d.above_t asc, d.miles nulls last, d.id
    limit n;
end;
$function$;

-- partners_near(p_lat double precision, p_lng double precision, p_radius_mi integer, p_limit integer) · may call: authenticated, service_role
CREATE OR REPLACE FUNCTION public.partners_near(p_lat double precision, p_lng double precision, p_radius_mi integer, p_limit integer DEFAULT 24)
 RETURNS TABLE(id uuid, name text, username text, avatar text, bio text, location text, disciplines jsonb, sport_grade text, trad_grade text, boulder_grade text, show_name boolean, resume_public boolean, availability text[], avail_week text[], hiking_speed_ft_hr integer, free_until date, dist_mi integer)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  r double precision := least(greatest(coalesce(p_radius_mi, 50), 10), 500);
  n integer := least(greatest(coalesce(p_limit, 24), 1), 50);
begin
  if auth.uid() is null then raise exception 'sign in to search for partners'; end if;
  if p_lat is null or p_lng is null or p_lat not between -90 and 90 or p_lng not between -180 and 180 then
    raise exception 'a valid origin is required';
  end if;
  return query
    with d as (
      select p.*, 3958.8 * 2 * asin(sqrt(
               power(sin(radians((round(z.lat::numeric, 1))::double precision - p_lat) / 2), 2)
             + cos(radians(p_lat)) * cos(radians((round(z.lat::numeric, 1))::double precision)) * power(sin(radians((round(z.lng::numeric, 1))::double precision - p_lng) / 2), 2))) as miles
      from profiles p
      join profile_zips pz on pz.user_id = p.id
      join zip_centroids z on z.zip = pz.zip
      where p.discoverable = true and p.id <> auth.uid() and not profile_owner_blocked_me(p.id)
        and private.is_active_user(p.id)
    )
    select d.id, d.public_name, d.username, d.avatar, d.bio, d.location, d.disciplines,
           d.sport_grade, d.trad_grade, d.boulder_grade, d.show_name, d.resume_public,
           d.availability, d.avail_week, d.hiking_speed_ft_hr, d.free_until,
           (greatest(1, ceil(d.miles / 5.0)) * 5)::integer as dist_mi
    from d where d.miles <= r order by d.miles, d.id limit n;
end;
$function$;

-- people_you_may_know(p_limit integer) · may call: authenticated, service_role
CREATE OR REPLACE FUNCTION public.people_you_may_know(p_limit integer DEFAULT 12)
 RETURNS TABLE(id uuid, mutuals integer, crews_together integer, logged_together integer)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  with me as (select auth.uid() as uid),
  friends as (
    select case when c.requester = me.uid then c.addressee else c.requester end as f
      from connections c, me
     where c.status = 'accepted' and (c.requester = me.uid or c.addressee = me.uid)
  ),
  fof as (
    select case when c.requester = f.f then c.addressee else c.requester end as x, count(*)::int as n
      from connections c join friends f on (c.requester = f.f or c.addressee = f.f)
      join profiles fp on fp.id = f.f
     where c.status = 'accepted'
       -- Counted only through a friend who lets themselves be shown as a mutual, the same rule
       -- mutual_connections() applies (0184), so the card's "N mutual friends" is the list the
       -- Mutual friends sheet and the profile name. Before, a friend who had turned the switch off
       -- was still counted: "2 mutual friends" over one name, and a number that told you a hidden
       -- friend of yours knows this person.
       and fp.mutuals_visible
     group by 1
  ),
  crewmates as (
    select b.user_id as x, count(distinct a.crew_id)::int as n
      from crew_members a join crew_members b on a.crew_id = b.crew_id, me
     where a.user_id = me.uid and a.status = 'confirmed' and b.status = 'confirmed' and b.user_id <> me.uid
     group by 1
  ),
  logmates as (
    select p.x as x, count(*)::int as n
      from climb_logs l, me, lateral unnest(coalesce(l.partners, '{}'::uuid[])) as p(x)
     where l.user_id = me.uid and p.x is not null
     group by 1
  ),
  cand as (
    select x, sum(m)::int as mutuals, sum(cr)::int as crews_together, sum(lg)::int as logged_together from (
      select x, n as m, 0 as cr, 0 as lg from fof
      union all select x, 0, n, 0 from crewmates
      union all select x, 0, 0, n from logmates
    ) u group by x
  )
  select c.x, c.mutuals, c.crews_together, c.logged_together
    from cand c join profiles p on p.id = c.x, me
   where c.x <> me.uid
     and not exists (select 1 from connections k
                      where least(k.requester, k.addressee) = least(c.x, me.uid)
                        and greatest(k.requester, k.addressee) = greatest(c.x, me.uid))
     and not exists (select 1 from blocked_users b
                      where (b.blocker = me.uid and b.blocked = c.x) or (b.blocker = c.x and b.blocked = me.uid))
     and private.is_active_user(c.x)
     and p.requests_from <> 'nobody'
     -- Someone who hid from discovery or hid their mutuals is suggested only to people they actually
     -- climbed or crewed with, never as a friend-of-a-friend.
     and (c.crews_together > 0 or c.logged_together > 0
          or (coalesce(p.discoverable, true) and coalesce(p.mutuals_visible, true)))
   order by (c.crews_together * 3 + c.logged_together * 3 + c.mutuals) desc, c.x
   limit greatest(1, least(coalesce(p_limit, 12), 50));
$function$;

-- photo_is_first_use(p_log uuid, p_hash text) · may call: service_role
CREATE OR REPLACE FUNCTION public.photo_is_first_use(p_log uuid, p_hash text)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select p_hash is not null and p_hash ~ '^[0-9a-f]{16}$'
     and not exists (
       select 1 from climb_logs mine, climb_logs o
        where mine.id = p_log and o.id <> p_log
          and o.photo_hash ~ '^[0-9a-f]{16}$'
          and bit_count(('x' || o.photo_hash)::bit(64) # ('x' || p_hash)::bit(64)) <= 8
          and (o.created_at, o.id) < (mine.created_at, mine.id));
$function$;

-- photo_likes_for(p_route text, p_urls text[]) · may call: anon, authenticated, service_role
CREATE OR REPLACE FUNCTION public.photo_likes_for(p_route text, p_urls text[])
 RETURNS TABLE(photo_url text, likes integer, mine boolean)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select l.photo_url, count(*)::integer, coalesce(bool_or(l.user_id = auth.uid()), false)
    from photo_likes l
   where l.route_id = p_route and l.photo_url = any (p_urls[1:300])
   group by l.photo_url;
$function$;

-- picker_grade_num(p text, OUT sys text, OUT num numeric) · may call: anon, authenticated, public, service_role
CREATE OR REPLACE FUNCTION public.picker_grade_num(p text, OUT sys text, OUT num numeric)
 RETURNS record
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select
    case
      when t ~ '^5\.\d+[abcd]?[+-]?$' then 'yds'
      when t ~ '^V(B|\d+)[+-]?$' then 'v'
      when t ~ '^WI\d\+?$' then 'wi'
      when t ~ '^M\d+\+?$' then 'm'
      when t ~ '^[AC]\d\+?$' then 'aid'
      when t ~ '^CLASS \d$' then 'class'
    end,
    case
      when t ~ '^5\.\d+[abcd]?[+-]?$' then
        (substring(t from '^5\.(\d+)'))::numeric
        + coalesce(
            case substring(t from '^5\.\d+([abcd])') when 'a' then 0.25 when 'b' then 0.5 when 'c' then 0.75 when 'd' then 0.9 end,
            case when (substring(t from '^5\.(\d+)'))::int >= 10 then
              case substring(t from '^5\.\d+([+-])$') when '+' then 0.75 when '-' then 0.25 else 0.5 end
            end,
            0)
      when t ~ '^VB[+-]?$' then -1
      when t ~ '^V\d+[+-]?$' then (substring(t from '^V(\d+)'))::numeric
      when t ~ '^WI\d\+?$' then (substring(t from '^WI(\d)'))::numeric
      when t ~ '^M\d+\+?$' then (substring(t from '^M(\d+)'))::numeric
      when t ~ '^[AC]\d\+?$' then (substring(t from '^[AC](\d)'))::numeric
      when t ~ '^CLASS \d$' then (substring(t from '^CLASS (\d)$'))::numeric
    end
  from (select case when upper(btrim(p)) ~ '^5\.' then lower(btrim(p)) else upper(btrim(p)) end as t) x;
$function$;

-- place_regions() · may call: anon, authenticated, public, service_role
CREATE OR REPLACE FUNCTION public.place_regions()
 RETURNS TABLE(ord integer, abbr text, name text)
 LANGUAGE sql
 IMMUTABLE PARALLEL SAFE
 SET search_path TO 'public', 'pg_temp'
AS $function$
  values
    (1, 'AL', 'Alabama'), (2, 'AK', 'Alaska'), (3, 'AZ', 'Arizona'), (4, 'AR', 'Arkansas'),
    (5, 'CA', 'California'), (6, 'CO', 'Colorado'), (7, 'CT', 'Connecticut'), (8, 'DE', 'Delaware'),
    (9, 'FL', 'Florida'), (10, 'GA', 'Georgia'), (11, 'HI', 'Hawaii'), (12, 'ID', 'Idaho'),
    (13, 'IL', 'Illinois'), (14, 'IN', 'Indiana'), (15, 'IA', 'Iowa'), (16, 'KS', 'Kansas'),
    (17, 'KY', 'Kentucky'), (18, 'LA', 'Louisiana'), (19, 'ME', 'Maine'), (20, 'MD', 'Maryland'),
    (21, 'MA', 'Massachusetts'), (22, 'MI', 'Michigan'), (23, 'MN', 'Minnesota'), (24, 'MS', 'Mississippi'),
    (25, 'MO', 'Missouri'), (26, 'MT', 'Montana'), (27, 'NE', 'Nebraska'), (28, 'NV', 'Nevada'),
    (29, 'NH', 'New Hampshire'), (30, 'NJ', 'New Jersey'), (31, 'NM', 'New Mexico'), (32, 'NY', 'New York'),
    (33, 'NC', 'North Carolina'), (34, 'ND', 'North Dakota'), (35, 'OH', 'Ohio'), (36, 'OK', 'Oklahoma'),
    (37, 'OR', 'Oregon'), (38, 'PA', 'Pennsylvania'), (39, 'RI', 'Rhode Island'), (40, 'SC', 'South Carolina'),
    (41, 'SD', 'South Dakota'), (42, 'TN', 'Tennessee'), (43, 'TX', 'Texas'), (44, 'UT', 'Utah'),
    (45, 'VT', 'Vermont'), (46, 'VA', 'Virginia'), (47, 'WA', 'Washington'), (48, 'WV', 'West Virginia'),
    (49, 'WI', 'Wisconsin'), (50, 'WY', 'Wyoming'), (51, 'DC', 'District of Columbia'), (52, 'AB', 'Alberta'),
    (53, 'BC', 'British Columbia'), (54, 'MB', 'Manitoba'), (55, 'NB', 'New Brunswick'), (56, 'NL', 'Newfoundland and Labrador'),
    (57, 'NS', 'Nova Scotia'), (58, 'ON', 'Ontario'), (59, 'PE', 'Prince Edward Island'), (60, 'QC', 'Quebec'),
    (61, 'SK', 'Saskatchewan'), (62, 'YT', 'Yukon'), (63, 'NT', 'Northwest Territories'), (64, 'NU', 'Nunavut')
$function$;

-- places_search(q text, st text, lim integer) · may call: anon, authenticated, service_role
CREATE OR REPLACE FUNCTION public.places_search(q text, st text DEFAULT NULL::text, lim integer DEFAULT 8)
 RETURNS TABLE(id text, name text, region text, country text, county text)
 LANGUAGE plpgsql
 STABLE
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  c text := search_canon(q);
  pats text[] := search_patterns(q);
  longest text;
  n integer := least(greatest(coalesce(lim, 8), 1), 20);
  got integer := 0;
  rk text := format('(pl.name_canon = %L) desc, (pl.region = %L) desc, pl.pop desc nulls last, pl.name, pl.id', c, upper(coalesce(st, '')));
begin
  if c = '' then return; end if;
  return query execute format(
    'select pl.id, pl.name, pl.region, pl.country, pl.county from places pl where pl.name_canon like %L order by %s limit %s',
    c || '%', rk, n);
  get diagnostics got = row_count;
  if got < n and length(c) >= 3 then
    select p into longest from unnest(pats) p order by length(p) desc limit 1;
    return query execute format(
      'select pl.id, pl.name, pl.region, pl.country, pl.county from places pl where pl.name_search ilike %L and pl.name_search ilike all (%L::text[]) and pl.name_canon not like %L order by %s limit %s',
      longest, pats, c || '%', rk, n - got);
  end if;
end $function$;

-- places_set_search() · may call: anon, authenticated, public, service_role
CREATE OR REPLACE FUNCTION public.places_set_search()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_temp'
AS $function$
begin
  new.name_search := search_norm(new.name);
  new.name_canon := search_canon(new.name);
  return new;
end $function$;

-- prevent_self_admin() · may call: anon, authenticated, public, service_role
CREATE OR REPLACE FUNCTION public.prevent_self_admin()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
begin
  if tg_op = 'INSERT' then
    if (new.is_admin or coalesce(new.is_reviewer, false)) and not is_admin(auth.uid()) then
      raise exception 'only an admin can change is_admin or is_reviewer' using errcode = '42501';
    end if;
  elsif new.is_admin is distinct from old.is_admin or new.is_reviewer is distinct from old.is_reviewer then
    if not is_admin(auth.uid()) then
      raise exception 'only an admin can change is_admin or is_reviewer';
    end if;
  end if;
  return new;
end; $function$;

-- profile_owner_blocked_me(target uuid) · may call: anon, authenticated, public, service_role
CREATE OR REPLACE FUNCTION public.profile_owner_blocked_me(target uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select exists (
    select 1 from blocked_users
    where blocker = target and blocked = auth.uid()
  );
$function$;

-- profile_search_ids(p_term text) · may call: anon, authenticated, service_role
CREATE OR REPLACE FUNCTION public.profile_search_ids(p_term text)
 RETURNS SETOF uuid
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  t text := btrim(coalesce(p_term, ''));
begin
  if t = '' or length(t) > 80 then return; end if;
  return query
    select p.id from profiles p
     where (p.public_name ilike '%' || t || '%' or p.username ilike '%' || t || '%')
       and (auth.uid() is null or not profile_owner_blocked_me(p.id))
       and private.is_active_user(p.id)
     order by p.id
     limit 8;
end;
$function$;

-- profiles_username_lock() · may call: anon, authenticated, public, service_role
CREATE OR REPLACE FUNCTION public.profiles_username_lock()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
begin
  if tg_op = 'INSERT' then
    new.username_changes := 0;
    new.username_set_at := case when coalesce(new.username, '') <> '' then now() else null end;
    return new;
  end if;

  -- The bookkeeping is never the client's to write.
  new.username_set_at := old.username_set_at;
  new.username_changes := old.username_changes;

  if new.username is not distinct from old.username then
    return new;
  end if;

  if coalesce(current_setting('climbmatch.username_override', true), '') = 'on' then
    new.username_set_at := coalesce(old.username_set_at, now());
    return new;
  end if;

  if coalesce(old.username, '') = '' then
    if coalesce(new.username, '') <> '' then new.username_set_at := now(); end if;
    return new;
  end if;

  if coalesce(new.username, '') = '' then
    raise exception 'username_locked: your username can''t be removed' using errcode = 'P0001';
  end if;

  if old.username_changes >= 1
     or coalesce(old.username_set_at, now()) < now() - interval '7 days' then
    raise exception 'username_locked: your username is locked — contact support to change it' using errcode = 'P0001';
  end if;

  new.username_changes := old.username_changes + 1;
  return new;
end; $function$;

-- proposal_num(t text) · may call: anon, authenticated, public, service_role
CREATE OR REPLACE FUNCTION public.proposal_num(t text)
 RETURNS numeric
 LANGUAGE sql
 IMMUTABLE
AS $function$
  select case when btrim(coalesce(t,'')) ~ '^-?\d+(\.\d+)?$' then btrim(t)::numeric else null end;
$function$;

-- push_allowed(p_user uuid) · may call: service_role
CREATE OR REPLACE FUNCTION public.push_allowed(p_user uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select coalesce((select value = 'true' from app_settings where key = 'push_open'), false)
      or exists (select 1 from profiles where id = p_user and is_admin)
      or exists (select 1 from auth.users where id = p_user and email like '%@climbmatch-manual.invalid');
$function$;

-- push_comment_flush(p_min_age interval) · may call: service_role
CREATE OR REPLACE FUNCTION public.push_comment_flush(p_min_age interval DEFAULT '00:00:45'::interval)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  r     record;
  v_n   integer := 0;
  v_who text;
begin
  delete from push_comment_pending where first_at < now() - interval '1 day';
  for r in
    select q.comment_id, q.user_id, q.kind, q.text_snapshot, q.first_at, q.requeues,
           c.user_id as author, c.text, c.target_id, c.deleted, c.moderation
      from push_comment_pending q
      left join comments c on c.id = q.comment_id
     where q.created_at <= now() - p_min_age
     order by q.created_at
     limit 500
       for update of q skip locked
  loop
    delete from push_comment_pending where comment_id = r.comment_id and user_id = r.user_id;
    if not found then continue; end if;
    begin
      if r.author is null or r.deleted or r.moderation <> 'visible' or not push_comment_readable_by(r.target_id, r.user_id) then
        continue;
      end if;
      if r.text_snapshot is distinct from r.text then
        -- Edited since it was queued: the new words get their own wait and screening -- at most three times.
        if r.requeues < 3 and (r.kind in ('reply', 'own') or push_comment_names(r.text, r.user_id)) then
          insert into push_comment_pending (comment_id, user_id, kind, text_snapshot, first_at, requeues)
          values (r.comment_id, r.user_id, r.kind, r.text, r.first_at, r.requeues + 1)
          on conflict do nothing;
        end if;
        continue;
      end if;
      v_who := push_name(r.author);
      if push_enqueue(r.user_id, 'discussion', r.author,
                      v_who || case r.kind when 'reply' then ' replied to you'
                                           when 'own' then ' commented on your trip report'
                                           else ' mentioned you' end,
                      'On ' || case when r.kind = 'own' then coalesce(push_report_climb(r.target_id), 'your trip report')
                                    else push_comment_place(r.target_id) end
                            || ': ' || push_comment_preview(r.text),
                      '?push=comment&id=' || r.comment_id, 'comment-' || left(r.target_id, 80)) then
        v_n := v_n + 1;
      end if;
    exception when others then
      raise notice 'push_comment_flush skipped one: %', sqlerrm;
    end;
  end loop;
  return v_n;
end;
$function$;

-- push_comment_names(p_text text, p_user uuid) · may call: service_role
CREATE OR REPLACE FUNCTION public.push_comment_names(p_text text, p_user uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select exists (
    select 1
      from (select lower(rtrim(x[1], '.-')) as handle
              from regexp_matches(coalesce(p_text, ''), '(?:^|[^A-Za-z0-9_])@([A-Za-z0-9_.-]{2,40})', 'g') as x
             limit 10) t
      join profiles p on lower(p.username) = t.handle
     where p.id = p_user);
$function$;

-- push_comment_place(p_target text) · may call: service_role
CREATE OR REPLACE FUNCTION public.push_comment_place(p_target text)
 RETURNS text
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  v_base text := coalesce(p_target, '');
  v_name text;
begin
  if v_base like 'gp\_%' then
    select g.name into v_name from group_posts p join groups g on g.id = p.group_id where p.id::text = substr(v_base, 4);
    return coalesce(v_name, 'a group');
  end if;
  if v_base like 'tr\_%' then return 'a trip report'; end if;
  -- A photo, a pitch or one of a route's old per-tab threads (lib/routeThread.js) lives on the route.
  v_base := regexp_replace(v_base, '__photo__.*$', '');
  v_base := regexp_replace(v_base, '_pitch_[^_]+$', '');
  v_base := regexp_replace(v_base, '__(planner|partners|safety|conditions)$', '');
  select r.name into v_name from routes r where r.id = v_base;
  if v_name is null then select a.name into v_name from areas a where a.id = v_base; end if;
  return coalesce(v_name, 'a discussion');
end;
$function$;

-- push_comment_preview(p_text text) · may call: anon, authenticated, public, service_role
CREATE OR REPLACE FUNCTION public.push_comment_preview(p_text text)
 RETURNS text
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select case when char_length(t) > 80 then left(t, 79) || '…' else t end
    from (select btrim(regexp_replace(regexp_replace(regexp_replace(coalesce(p_text, ''),
                   '\[([^\]]*)\]\([^)]*\)', '\1', 'g'),   -- [words](address) -> words
                   '[*_~`>#]', '', 'g'),                    -- bold, italic, strike, code, quote, heading marks
                   '\s+', ' ', 'g')) as t) s;
$function$;

-- push_comment_readable_by(p_target text, p_user uuid) · may call: service_role
CREATE OR REPLACE FUNCTION public.push_comment_readable_by(p_target text, p_user uuid)
 RETURNS boolean
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  v_log record;
begin
  if p_target is null then return true; end if;
  if p_target like 'gp\_%' then
    return exists (select 1 from group_posts p
                    where p.id::text = substr(p_target, 4)
                      and (p.moderation = 'visible' or p.author = p_user)   -- the author still reads a held post (0263)
                      and exists (select 1 from group_members gm where gm.group_id = p.group_id
                                   and gm.user_id = p_user and gm.status = 'active'));  -- but only a MEMBER reads the group
  end if;
  if p_target like 'tr\_%' then
    select l.user_id, l.trip_report_visibility, l.crew_id, l.moderation into v_log from climb_logs l where l.id::text = substr(p_target, 4);
    if not found then return false; end if;
    if v_log.user_id = p_user then return true; end if;
    if v_log.moderation <> 'visible' then return false; end if;
    return v_log.trip_report_visibility = 'public'
        or (v_log.trip_report_visibility = 'crew' and v_log.crew_id is not null
            and exists (select 1 from crew_members cm where cm.crew_id = v_log.crew_id and cm.user_id = p_user and cm.status = 'confirmed'))
        or (v_log.trip_report_visibility = 'friends' and are_friends(p_user, v_log.user_id));
  end if;
  -- 0621's event threads: readable where the event is (can_read_group_event's rule, asked for the recipient).
  if p_target like 'ge\_%' then
    return exists (select 1 from group_events e
                    where e.id::text = substr(p_target, 4)
                      and (exists (select 1 from group_members gm where gm.group_id = e.group_id
                                    and gm.user_id = p_user and gm.status = 'active')
                           or exists (select 1 from group_event_invites i where i.event_id = e.id and i.invitee = p_user)));
  end if;
  return true;
end;
$function$;

-- push_config() · may call: authenticated, service_role
CREATE OR REPLACE FUNCTION public.push_config()
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select jsonb_build_object(
    'allowed', auth.uid() is not null and push_allowed(auth.uid()),
    'key', (select value from app_settings where key = 'push_vapid_public'));
$function$;

-- push_crew_place(p_crew uuid) · may call: service_role
CREATE OR REPLACE FUNCTION public.push_crew_place(p_crew uuid)
 RETURNS text
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select coalesce((select coalesce(r.name, a.name) from crews c
                     left join routes r on r.id = c.route_id
                     left join areas a on a.id = c.area_id
                    where c.id = p_crew), 'your crew');
$function$;

-- push_enqueue(p_user uuid, p_cat text, p_actor uuid, p_title text, p_body text, p_url text, p_tag text) · may call: service_role
CREATE OR REPLACE FUNCTION public.push_enqueue(p_user uuid, p_cat text, p_actor uuid, p_title text, p_body text, p_url text, p_tag text)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  v_id      uuid;
  v_url     text;
  v_secret  text;
  v_ts      text;
  v_headers jsonb := '{"Content-Type": "application/json"}'::jsonb;
begin
  if p_user is null or p_user = p_actor then return false; end if;
  if not push_allowed(p_user) then return false; end if;
  if not exists (select 1 from push_subscriptions where user_id = p_user) then return false; end if;
  if p_actor is not null and exists (select 1 from blocked_users b
                                      where (b.blocker = p_user and b.blocked = p_actor)
                                         or (b.blocker = p_actor and b.blocked = p_user)) then
    return false;
  end if;
  -- 0270: someone the recipient RESTRICTED reaches them quietly — no ping, whatever they did.
  if p_actor is not null and exists (select 1 from restricted_users r where r.restrictor = p_user and r.restricted = p_actor) then
    return false;
  end if;
  -- The bell's own switch for this category (0469). Off only when it is JSON false; unset or anything else is on.
  if p_cat is not null and exists (select 1 from notification_state ns where ns.user_id = p_user and ns.prefs -> p_cat = 'false'::jsonb) then
    return false;
  end if;
  -- THE CEILING (owner, 2026-12-10: "we can't be blowing people's phones up"): at most 10 pushes in any hour and 30 in
  -- a day, whatever they are about. Past it nothing buzzes; the bell in the app still shows everything. A fire alert
  -- (fire-, 0592) is exempt: a safety warning, already sent once per event, is the last push to swallow.
  -- The two numbers are app_settings push_cap_hour / push_cap_day when set to a whole number (a dial that needs no
  -- migration), 10 and 30 otherwise.
  if coalesce(p_tag, '') not like 'fire-%' and (
       (select count(*) from push_outbox where user_id = p_user and created_at > now() - interval '1 hour')
         >= coalesce((select value::int from app_settings where key = 'push_cap_hour' and value ~ '^\d{1,6}$'), 10)
    or (select count(*) from push_outbox where user_id = p_user and created_at > now() - interval '1 day')
         >= coalesce((select value::int from app_settings where key = 'push_cap_day' and value ~ '^\d{1,6}$'), 30)) then
    return false;
  end if;

  insert into push_outbox (user_id, title, body, url, tag)
  values (p_user, left(coalesce(p_title, 'ClimbMatch'), 80), left(coalesce(p_body, ''), 140), p_url, left(p_tag, 100))
  returning id into v_id;

  select value into v_url from app_settings where key = 'push_hook_url';
  if v_url is not null then
    begin
      select value into v_secret from app_secrets where key = 'push_hook_secret';
      if v_secret is not null then
        v_ts := floor(extract(epoch from clock_timestamp()))::bigint::text;
        v_headers := v_headers || jsonb_build_object(
          'x-screen-timestamp', v_ts,
          'x-screen-signature', encode(extensions.hmac(v_ts || '.push.' || v_id::text, v_secret, 'sha256'), 'hex'));
      end if;
      perform net.http_post(url := v_url, body := jsonb_build_object('kind', 'push', 'id', v_id), headers := v_headers);
    exception when others then
      raise notice 'push hook skipped: %', sqlerrm;
    end;
  end if;
  return true;
end;
$function$;

-- push_fire_alert(p_user uuid, p_alert text, p_title text, p_body text, p_url text, p_tag text) · may call: service_role
CREATE OR REPLACE FUNCTION public.push_fire_alert(p_user uuid, p_alert text, p_title text, p_body text, p_url text, p_tag text)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare v_alert text := left(coalesce(p_alert, ''), 200);
begin
  if p_user is null or v_alert = '' then return false; end if;
  delete from push_fire_sent where sent_at < now() - interval '60 days';
  insert into push_fire_sent (user_id, alert_id) values (p_user, v_alert) on conflict do nothing;
  if not found then return false; end if;
  if not push_enqueue(p_user, 'objectives', null, p_title, p_body, p_url, p_tag) then
    -- Refused (the hourly cap, or the switch turned off since the targets were read): not sent, so not remembered.
    delete from push_fire_sent where user_id = p_user and alert_id = v_alert;
    return false;
  end if;
  return true;
end;
$function$;

-- push_fire_scan() · may call: service_role
CREATE OR REPLACE FUNCTION public.push_fire_scan()
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  v_url    text;
  v_secret text;
  v_ts     text;
  v_id     uuid := gen_random_uuid();
begin
  if to_regclass('public.push_subscriptions') is null then return false; end if;
  if not exists (select 1 from push_subscriptions) then return false; end if;
  select value into v_url from app_settings where key = 'push_hook_url';
  select value into v_secret from app_secrets where key = 'push_hook_secret';
  if v_url is null or v_secret is null then return false; end if;
  v_ts := floor(extract(epoch from clock_timestamp()))::bigint::text;
  perform net.http_post(
    url := v_url,
    body := jsonb_build_object('kind', 'fire-scan', 'id', v_id),
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-screen-timestamp', v_ts,
      'x-screen-signature', encode(extensions.hmac(v_ts || '.fire-scan.' || v_id::text, v_secret, 'sha256'), 'hex')));
  return true;
exception when others then
  raise notice 'push_fire_scan skipped: %', sqlerrm;
  return false;
end;
$function$;

-- push_fire_targets() · may call: service_role
CREATE OR REPLACE FUNCTION public.push_fire_targets()
 RETURNS TABLE(user_id uuid, route_id text, route_name text, lat double precision, lng double precision)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
begin
  if to_regclass('public.push_subscriptions') is null then return; end if;
  return query
    select o.user_id, r.id, r.name, a.lat::double precision, a.lng::double precision
      from objectives o
      join routes r on r.id = o.route_id
      join areas a on a.id = r.area_id
     where a.lat is not null and a.lng is not null
       and private.objective_live(o.user_id, o.route_id, coalesce(o.revived_at, o.created_at))
       and push_allowed(o.user_id)
       and exists (select 1 from push_subscriptions s where s.user_id = o.user_id)
       and not exists (select 1 from notification_state ns where ns.user_id = o.user_id and ns.prefs -> 'objectives' = 'false'::jsonb)
     order by o.user_id, o.created_at nulls last, r.id;
end;
$function$;

-- push_muted(p_user uuid, p_kind text, p_target uuid) · may call: service_role
CREATE OR REPLACE FUNCTION public.push_muted(p_user uuid, p_kind text, p_target uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select exists (select 1 from conversation_state cs
                  where cs.user_id = p_user and cs.kind = p_kind and cs.target_id = p_target
                    and cs.muted_until is not null and cs.muted_until > now());
$function$;

-- push_name(p_user uuid) · may call: service_role
CREATE OR REPLACE FUNCTION public.push_name(p_user uuid)
 RETURNS text
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select coalesce((select case when pr.show_name and coalesce(btrim(pr.name), '') <> '' then btrim(pr.name)
                               when coalesce(pr.username, '') <> '' then '@' || pr.username end
                     from profiles pr where pr.id = p_user), 'A climber');
$function$;

-- push_on_climb_log() · may call: anon, authenticated, public, service_role
CREATE OR REPLACE FUNCTION public.push_on_climb_log()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  v_route text;
  r       record;
  v_named boolean;
begin
  if new.moderation <> 'visible' or new.date_climbed < current_date - 14 or new.date_climbed > current_date + 1 then return null; end if;
  select name into v_route from routes where id = new.route_id;
  if v_route is null then return null; end if;
  for r in select o.user_id as uid from objectives o where o.route_id = new.route_id and o.user_id <> new.user_id and private.objective_live(o.user_id, o.route_id, coalesce(o.revived_at, o.created_at)) limit 200
  loop
    begin
      -- once a day per climb (owner, 2026-12-10): a popular climb on your list does not buzz with every log
      if push_sent_lately(r.uid, 'objlog-' || new.route_id) then continue; end if;
      v_named := new.trip_report_visibility = 'public'
              or (new.trip_report_visibility = 'friends' and exists (
                    select 1 from connections c where c.status = 'accepted'
                       and ((c.requester = new.user_id and c.addressee = r.uid) or (c.requester = r.uid and c.addressee = new.user_id))))
              or (new.trip_report_visibility = 'crew' and new.crew_id is not null and exists (
                    select 1 from crew_members cm where cm.crew_id = new.crew_id and cm.user_id = r.uid and cm.status = 'confirmed'));
      perform push_enqueue(r.uid, 'objectives', new.user_id, v_route,
                           case when v_named then push_name(new.user_id) else 'A climber' end || ' logged it. It’s on your objectives.',
                           '?route=' || new.route_id, 'objlog-' || new.route_id);
    exception when others then
      raise notice 'push_on_climb_log skipped one climber: %', sqlerrm;
    end;
  end loop;
  return null;
exception when others then
  raise notice 'push_on_climb_log skipped: %', sqlerrm;
  return null;
end;
$function$;

-- push_on_comment() · may call: anon, authenticated, public, service_role
CREATE OR REPLACE FUNCTION public.push_on_comment()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  v_parent uuid;
  v_owner  uuid;
  m        record;
begin
  if to_regclass('public.push_subscriptions') is null then return null; end if;
  if new.deleted or new.moderation <> 'visible' then return null; end if;

  -- h. A reply: to the author of the comment answered.
  if new.parent_id is not null then
    select c.user_id into v_parent from comments c where c.id = new.parent_id and not c.deleted;
    if v_parent is not null and v_parent <> new.user_id and push_comment_readable_by(new.target_id, v_parent) then
      insert into push_comment_pending (comment_id, user_id, kind, text_snapshot) values (new.id, v_parent, 'reply', new.text) on conflict do nothing;
    end if;
  end if;

  -- i. A mention: every climber whose @handle the words name (at most 10), not the one just queued above.
  for m in
    select distinct p.id
      from (select lower(rtrim(x[1], '.-')) as handle  -- "@sam." ends a sentence; the handle is sam
              from regexp_matches(coalesce(new.text, ''), '(?:^|[^A-Za-z0-9_])@([A-Za-z0-9_.-]{2,40})', 'g') as x
             limit 10) t
      join profiles p on lower(p.username) = t.handle
     where p.id <> new.user_id and p.id is distinct from v_parent
  loop
    if push_comment_readable_by(new.target_id, m.id) then
      insert into push_comment_pending (comment_id, user_id, kind, text_snapshot) values (new.id, m.id, 'mention', new.text) on conflict do nothing;
    end if;
  end loop;

  -- j. A comment on YOUR trip report or logged climb: to its author, unless a reply or a mention above already
  --    queued them for this comment (the key is one row per comment per climber).
  if new.target_id like 'tr\_%' then
    select l.user_id into v_owner from climb_logs l where l.id::text = substr(new.target_id, 4);
    if v_owner is not null and v_owner <> new.user_id and push_comment_readable_by(new.target_id, v_owner) then
      insert into push_comment_pending (comment_id, user_id, kind, text_snapshot) values (new.id, v_owner, 'own', new.text) on conflict do nothing;
    end if;
  end if;
  return null;
exception when others then
  raise notice 'push_on_comment skipped: %', sqlerrm;
  return null;
end;
$function$;

-- push_on_connection() · may call: anon, authenticated, public, service_role
CREATE OR REPLACE FUNCTION public.push_on_connection()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
begin
  if new.status = 'pending' and (tg_op = 'INSERT' or old.status is distinct from 'pending')
     and not push_sent_lately(new.addressee, 'freq-' || new.requester) then
    perform push_enqueue(new.addressee, 'requests', new.requester, push_name(new.requester), 'Sent you a friend request',
                         '?push=requests', 'freq-' || new.requester);
  end if;
  return null;
exception when others then
  raise notice 'push_on_connection skipped: %', sqlerrm;
  return null;
end;
$function$;

-- push_on_crew_day() · may call: anon, authenticated, public, service_role
CREATE OR REPLACE FUNCTION public.push_on_crew_day()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  d       text;
  v_actor uuid;
  v_place text;
  v_label text;
  r       record;
begin
  if new.dismissed or new.agreed_date is not null or jsonb_typeof(new.dates) <> 'array' then return null; end if;
  for d in
    select x from jsonb_array_elements_text(new.dates) x
    except
    select y from jsonb_array_elements_text(case when jsonb_typeof(old.dates) = 'array' then old.dates else '[]'::jsonb end) y
  loop
    if d !~ '^\d{4}-\d{2}-\d{2}$' then continue; end if;
    -- WHO PROPOSED IT is whoever is writing (auth.uid()); date_proposers is only a convention the organiser could
    -- fill with anyone's id (0635). Without a signed-in writer (the service role), the recorded proposer, if it is a uuid.
    v_actor := coalesce(auth.uid(),
                        case when (new.date_proposers ->> d) ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
                             then (new.date_proposers ->> d)::uuid end,
                        new.created_by);
    v_place := coalesce(v_place, push_crew_place(new.id));
    v_label := to_char(d::date, 'Dy, Mon FMDD');
    for r in
      select cm.user_id as uid from crew_members cm where cm.crew_id = new.id and cm.status = 'confirmed'
      union
      select new.created_by where new.created_by is not null
    loop
      begin
        -- once a day per crew (owner, 2026-12-10): several dates put forward in a day buzz once
        if push_sent_lately(r.uid, 'cday-' || new.id) then continue; end if;
        perform push_enqueue(r.uid, 'crew', v_actor, push_name(v_actor),
                             'Proposed ' || v_label || ' for the ' || v_place || ' crew. Can you make it?',
                             '?push=crew&id=' || new.id, 'cday-' || new.id);
      exception when others then
        raise notice 'push_on_crew_day skipped one member: %', sqlerrm;
      end;
    end loop;
  end loop;
  return null;
exception when others then
  raise notice 'push_on_crew_day skipped: %', sqlerrm;
  return null;
end;
$function$;

-- push_on_crew_member() · may call: anon, authenticated, public, service_role
CREATE OR REPLACE FUNCTION public.push_on_crew_member()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  v_org uuid;
begin
  if tg_op = 'UPDATE' and old.status is not distinct from new.status then return null; end if;
  if new.status = 'invited' then
    perform push_enqueue(new.user_id, 'crew', new.invited_by, push_name(new.invited_by),
                         'Invited you to the ' || push_crew_place(new.crew_id) || ' crew', '?push=requests', 'cinv-' || new.crew_id);
  elsif new.status = 'pending' then
    select created_by into v_org from crews where id = new.crew_id;
    if push_sent_lately(v_org, 'cjoin-' || new.crew_id || '-' || new.user_id) then return null; end if;
    perform push_enqueue(v_org, 'crew', new.user_id, push_name(new.user_id),
                         'Asked to join your ' || push_crew_place(new.crew_id) || ' crew', '?push=crew&id=' || new.crew_id,
                         'cjoin-' || new.crew_id || '-' || new.user_id);
  end if;
  return null;
exception when others then
  raise notice 'push_on_crew_member skipped: %', sqlerrm;
  return null;
end;
$function$;

-- push_on_crew_message() · may call: anon, authenticated, public, service_role
CREATE OR REPLACE FUNCTION public.push_on_crew_message()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  m       record;
  v_who   text;
  v_place text;
  v_prev  text;
  v_tag   text := 'crewchat-' || new.crew_id;
begin
  if new.moderation <> 'visible' then return null; end if;
  v_who := push_name(new.user_id);
  v_place := push_crew_place(new.crew_id);
  v_prev := push_preview(new.body, new.image_url, new.video_path);
  for m in
    select cm.user_id, p.username,
           coalesce(cr.last_read_at, cm.confirmed_at, cm.joined_at, '-infinity'::timestamptz) as seen_to
      from crew_members cm
      join profiles p on p.id = cm.user_id
      left join crew_reads cr on cr.crew_id = cm.crew_id and cr.user_id = cm.user_id
     where cm.crew_id = new.crew_id and cm.status = 'confirmed' and cm.user_id <> new.user_id
  loop
    begin
      if push_muted(m.user_id, 'crew', new.crew_id) then continue; end if;
      if (coalesce(m.username, '') <> ''
            and coalesce(new.body, '') ~* ('(^|[^a-z0-9_])@' || regexp_replace(m.username, '([^a-zA-Z0-9_])', '\\\1', 'g') || '($|[^a-z0-9_])'))
         or not exists (select 1 from push_outbox po
                         where po.user_id = m.user_id and po.tag = v_tag and po.created_at > m.seen_to
                           and (po.shown_at is not null or po.created_at > now() - interval '5 minutes')) then
        perform push_enqueue(m.user_id, 'crew', new.user_id, v_who || ' in ' || v_place, v_prev,
                             '?push=crewchat&id=' || new.crew_id, v_tag);
      end if;
    exception when others then
      raise notice 'push_on_crew_message skipped one member: %', sqlerrm;
    end;
  end loop;
  return null;
exception when others then
  raise notice 'push_on_crew_message skipped: %', sqlerrm;
  return null;
end;
$function$;

-- push_on_group_member() · may call: anon, authenticated, public, service_role
CREATE OR REPLACE FUNCTION public.push_on_group_member()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  v_name text;
  r      record;
begin
  if tg_op = 'UPDATE' and old.status is not distinct from new.status then return null; end if;
  if new.status not in ('invited', 'pending') then return null; end if;
  select name into v_name from groups where id = new.group_id and moderation = 'visible';
  if v_name is null then return null; end if;
  if new.status = 'invited' then
    perform push_enqueue(new.user_id, 'requests', new.invited_by, push_name(new.invited_by),
                         'Invited you to join ' || v_name, '?push=requests', 'ginv-' || new.group_id);
  else
    for r in select gm.user_id as uid from group_members gm
              where gm.group_id = new.group_id and gm.status = 'active' and gm.role in ('owner', 'moderator')
    loop
      begin
        if push_sent_lately(r.uid, 'gjoin-' || new.group_id || '-' || new.user_id) then continue; end if;
        perform push_enqueue(r.uid, 'requests', new.user_id, push_name(new.user_id),
                             'Asked to join ' || v_name, '?push=requests', 'gjoin-' || new.group_id || '-' || new.user_id);
      exception when others then
        raise notice 'push_on_group_member skipped one owner: %', sqlerrm;
      end;
    end loop;
  end if;
  return null;
exception when others then
  raise notice 'push_on_group_member skipped: %', sqlerrm;
  return null;
end;
$function$;

-- push_on_message() · may call: anon, authenticated, public, service_role
CREATE OR REPLACE FUNCTION public.push_on_message()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
begin
  if new.moderation <> 'visible' or push_muted(new.recipient_id, 'dm', new.sender_id) then return null; end if;
  -- ONCE UNTIL READ (owner, 2026-12-10), crew chat's rule (0600/0610) for a direct conversation: quiet while an EARLIER
  -- message from this sender is still unread and a push about the conversation went out since it arrived (shown, or
  -- under 5 minutes old and maybe on its way). Opening the chat marks the messages read (markDmThreadRead), and the
  -- next message pushes again.
  if exists (select 1 from push_outbox po
              where po.user_id = new.recipient_id and po.tag = 'dm-' || new.sender_id
                and (po.shown_at is not null or po.created_at > now() - interval '5 minutes')
                and po.created_at >= (select min(m.created_at) from messages m
                                       where m.sender_id = new.sender_id and m.recipient_id = new.recipient_id
                                         and m.id <> new.id and m.read is not true)) then
    return null;
  end if;
  perform push_enqueue(new.recipient_id, 'crew', new.sender_id, push_name(new.sender_id),
                       push_preview(new.body, new.image_url, new.video_path), '?push=dm&id=' || new.sender_id, 'dm-' || new.sender_id);
  return null;
exception when others then
  raise notice 'push_on_message skipped: %', sqlerrm;
  return null;
end;
$function$;

-- push_outbox_purge() · may call: service_role
CREATE OR REPLACE FUNCTION public.push_outbox_purge()
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  n integer;
begin
  delete from push_outbox where created_at < now() - interval '2 days';
  get diagnostics n = row_count;
  return n;
end;
$function$;

-- push_preview(p_body text, p_image text, p_video text) · may call: anon, authenticated, public, service_role
CREATE OR REPLACE FUNCTION public.push_preview(p_body text, p_image text, p_video text)
 RETURNS text
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select case when coalesce(btrim(p_body), '') <> '' then
                case when char_length(btrim(p_body)) > 80 then left(regexp_replace(btrim(p_body), '\s+', ' ', 'g'), 79) || '…'
                     else regexp_replace(btrim(p_body), '\s+', ' ', 'g') end
              when coalesce(p_video, '') <> '' then 'Sent a video'
              when coalesce(p_image, '') <> '' then 'Sent a photo'
              else 'Sent a message' end;
$function$;

-- push_report_climb(p_target text) · may call: service_role
CREATE OR REPLACE FUNCTION public.push_report_climb(p_target text)
 RETURNS text
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select r.name from climb_logs l join routes r on r.id = l.route_id where l.id::text = substr(coalesce(p_target, ''), 4);
$function$;

-- push_sent_lately(p_user uuid, p_tag text) · may call: service_role
CREATE OR REPLACE FUNCTION public.push_sent_lately(p_user uuid, p_tag text)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select exists (select 1 from push_outbox where user_id = p_user and tag = left(p_tag, 100) and created_at > now() - interval '1 day');
$function$;

-- push_subscribe(p_endpoint text, p_p256dh text, p_auth text, p_user_agent text) · may call: authenticated, service_role
CREATE OR REPLACE FUNCTION public.push_subscribe(p_endpoint text, p_p256dh text, p_auth text, p_user_agent text DEFAULT NULL::text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
begin
  if auth.uid() is null then raise exception 'sign in first' using errcode = '42501'; end if;
  if not push_allowed(auth.uid()) then raise exception 'phone notifications are not open yet' using errcode = '42501'; end if;
  -- The push services browsers use, and nothing else (the same list as _shared/webpush.ts allowedPushEndpoint):
  -- send-push POSTs to this address, so it must never be one a climber chose.
  if p_endpoint is null or p_endpoint !~ '^https://(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|web\.push\.apple\.com|[a-z0-9.-]+\.push\.apple\.com|[a-z0-9.-]+\.notify\.windows\.com)/' then
    raise exception 'not a push service address' using errcode = '22023';
  end if;
  if coalesce(p_p256dh, '') !~ '^[A-Za-z0-9_-]{80,100}$' or coalesce(p_auth, '') !~ '^[A-Za-z0-9_-]{16,32}$' then
    raise exception 'not a push subscription key' using errcode = '22023';
  end if;
  if (select count(*) from push_subscriptions where user_id = auth.uid() and endpoint <> p_endpoint) >= 10 then
    delete from push_subscriptions where id = (select id from push_subscriptions where user_id = auth.uid() order by coalesce(last_ok_at, created_at) limit 1);
  end if;
  insert into push_subscriptions (user_id, channel, endpoint, p256dh, auth, user_agent)
  values (auth.uid(), 'web', p_endpoint, p_p256dh, p_auth, left(p_user_agent, 300))
  on conflict (endpoint) do update set user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth,
                                       user_agent = excluded.user_agent, created_at = now(), last_ok_at = null;
end;
$function$;

-- push_unsubscribe(p_endpoint text) · may call: authenticated, service_role
CREATE OR REPLACE FUNCTION public.push_unsubscribe(p_endpoint text)
 RETURNS void
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  delete from push_subscriptions where endpoint = p_endpoint and user_id = auth.uid();
$function$;

-- rank_breakdown(p_user uuid, p_area_id text) · may call: authenticated, service_role
CREATE OR REPLACE FUNCTION public.rank_breakdown(p_user uuid, p_area_id text DEFAULT NULL::text)
 RETURNS TABLE(log_id uuid, hidden boolean, route_id text, route_name text, grade text, area_name text, date_climbed date, tick_type text, tier text, disc text, raw_disc text, sent boolean, recent boolean, this_mo boolean, classic boolean, climb_ft numeric, send_pts numeric, onsight_pts numeric, route_key text, day_key text, peak_key text, summary jsonb)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
#variable_conflict use_column
declare
  me uuid := auth.uid();
  a_path ltree;
  salt text := gen_random_uuid()::text;
begin
  if me is null then raise exception 'sign in to see rankings'; end if;
  if p_user is null then raise exception 'which climber?'; end if;
  if p_user <> me and not exists (
       select 1 from profiles p
        where p.id = p_user and coalesce(p.show_on_ranks, true) and private.is_active_user(p.id)
          and not profile_owner_blocked_me(p.id)
          and not exists (select 1 from blocked_users b where b.blocker = me and b.blocked = p.id)) then
    raise exception 'this climber is not on the rankings';
  end if;
  if p_area_id is not null then
    select a.path into a_path from areas a where a.id = p_area_id;
    if a_path is null then raise exception 'unknown area %', p_area_id; end if;
  end if;

  return query
  with counted0 as (
    -- leaderboard()'s counted0, for one climber
    select rl.id, rl.route_id, rl.date_climbed, rl.tick_type, lower(coalesce(rl.tick_type, '')) as tt, rl.tier,
           cl.summited, rl.created_at, coalesce(ro.classic, false) as classic, ro.area_id, ro.name as rname, ro.grade as rgrade,
           ra.name as aname, ro.discipline as raw_disc,
           case when ro.discipline = 'rock' then 'trad' else ro.discipline end as disc,
           case when coalesce(ro.gain_ft, 0) > 0 then ro.gain_ft
                when coalesce(ro.length_m, 0) > 0 then round(ro.length_m * 3.28084) else 0 end as climb_ft,
           coalesce(rl.gps, false) as gps,
           (rl.date_climbed >= current_date - 365) as recent,
           (rl.date_climbed >= date_trunc('month', now() at time zone 'America/Los_Angeles')::date) as this_mo,
           rank_grade(ro.grade_system, ro.grade_num) as g,
           (p_user = me
            or cl.trip_report_visibility = 'public'
            or (cl.trip_report_visibility = 'friends' and are_friends(me, p_user))
            or (cl.trip_report_visibility = 'crew' and cl.crew_id in (
                  select cm.crew_id from crew_members cm where cm.user_id = me and cm.status = 'confirmed'))) as visible
      from rankable_logs(array[p_user]) rl
      join climb_logs cl on cl.id = rl.id
      join routes ro on ro.id = rl.route_id
      join areas ra on ra.id = ro.area_id
     where (a_path is null or ra.path <@ a_path)
       and lower(coalesce(rl.tick_type, '')) <> 'conditions'
  ),
  counted as (
    select c.*,
           (c.tt not in ('attempt', 'turned around', 'fell', 'hung', 'project')) as is_sent,
           row_number() over (partition by c.route_id order by c.date_climbed, c.created_at, c.id) as nth_on_route,
           greatest(0, c.g - case when c.tt in ('top-rope', 'follow') then 0.25 else 0 end) as g_style,
           case when c.tier = 'confirmed' or c.gps then 1.0 else 0 end::numeric as w
      from counted0 c
  ),
  scored as (
    select c.*,
           case when c.is_sent then (8 + c.g_style * c.g_style * 0.35) * c.w else 0 end::numeric as sp,
           case when c.tt in ('onsight', 'flash') and c.nth_on_route = 1 and c.disc in ('sport', 'trad', 'bouldering')
                then (10 + c.g * c.g * 0.3) * c.w else 0 end::numeric as op,
           ((c.tt = 'summit' or c.summited is true) and c.raw_disc in ('mountaineering', 'alpine', 'scrambling')) as is_summit
      from counted c
  ),
  -- every log under each key a board reads it by: 'all', its discipline, and rock for sport and trad (leaderboard()'s vkeys)
  keyed as (
    select s.*, k from scored s
    cross join lateral unnest(array['all'] || case when s.disc in ('sport', 'trad') then array[s.disc, 'rock'] else array[s.disc] end) as k
  ),
  -- per route: its best Send points over all logs and over the visible ones; whether it was sent this year, a classic
  route_best as (
    select k, route_id,
           max(sp) filter (where is_sent) as b_all, max(sp) filter (where is_sent and visible) as b_vis,
           bool_or(is_sent and recent) as s_rec, bool_or(is_sent and recent and visible) as s_rec_vis,
           bool_or(is_sent and classic) as cl, bool_or(is_sent and classic and visible) as cl_vis,
           bool_or(is_sent and this_mo) as s_mo, bool_or(is_sent and this_mo and visible) as s_mo_vis
      from keyed group by k, route_id
  ),
  route_agg as (
    select k,
           round(coalesce(sum(b_all), 0)) as p_total, coalesce(sum(b_vis), 0) as p_vis, coalesce(sum(b_all), 0) as p_exact,
           count(*) filter (where s_rec) as s_total, count(*) filter (where s_rec_vis) as s_vis,
           count(*) filter (where cl) as c_total, count(*) filter (where cl_vis) as c_vis,
           count(*) filter (where s_mo) as sm_total, count(*) filter (where s_mo_vis) as sm_vis
      from route_best group by k
  ),
  log_agg as (
    select k,
           round(coalesce(sum(op), 0)) as o_total, coalesce(sum(op) filter (where visible), 0) as o_vis, coalesce(sum(op), 0) as o_exact,
           coalesce(sum(climb_ft) filter (where is_sent and recent), 0) as v_total,
           coalesce(sum(climb_ft) filter (where is_sent and recent and visible), 0) as v_vis,
           count(distinct date_climbed) filter (where recent) as d_total,
           count(distinct date_climbed) filter (where recent and visible) as d_vis,
           count(distinct area_id) filter (where is_summit and recent) as py_total,
           count(distinct area_id) filter (where is_summit and recent and visible) as py_vis,
           count(distinct area_id) filter (where is_summit) as pl_total,
           count(distinct area_id) filter (where is_summit and visible) as pl_vis,
           coalesce(sum(climb_ft) filter (where is_sent and this_mo), 0) as vm_total,
           coalesce(sum(climb_ft) filter (where is_sent and this_mo and visible), 0) as vm_vis,
           count(distinct date_climbed) filter (where this_mo) as dm_total,
           count(distinct date_climbed) filter (where this_mo and visible) as dm_vis
      from keyed group by k
  ),
  per_key as (
    select l.k, r.p_total, r.p_vis, r.p_exact, r.s_total, r.s_vis, r.c_total, r.c_vis, r.sm_total, r.sm_vis,
           -- Onsight on All is rock + bouldering, each rounded apart, as leaderboard() scores it
           case when l.k = 'all' then (select coalesce(sum(o.o_total), 0) from log_agg o where o.k in ('rock', 'bouldering')) else l.o_total end as o_total,
           case when l.k = 'all' then (select coalesce(sum(o.o_vis), 0) from log_agg o where o.k in ('rock', 'bouldering')) else l.o_vis end as o_vis,
           case when l.k = 'all' then (select coalesce(sum(o.o_exact), 0) from log_agg o where o.k in ('rock', 'bouldering')) else l.o_exact end as o_exact,
           l.v_total, l.v_vis, l.d_total, l.d_vis, l.py_total, l.py_vis, l.pl_total, l.pl_vis,
           l.vm_total, l.vm_vis, l.dm_total, l.dm_vis
      from log_agg l left join route_agg r on r.k = l.k
  ),
  summary as (
    select jsonb_object_agg(pk.k, jsonb_build_object(
             'points',     jsonb_build_object('total', coalesce(pk.p_total, 0), 'vis', coalesce(pk.p_vis, 0), 'priv', coalesce(pk.p_exact, 0) > coalesce(pk.p_vis, 0)),
             'onsight',    jsonb_build_object('total', pk.o_total, 'vis', pk.o_vis, 'priv', pk.o_exact > pk.o_vis),
             'sendsYr',    jsonb_build_object('total', coalesce(pk.s_total, 0), 'vis', coalesce(pk.s_vis, 0), 'priv', coalesce(pk.s_total, 0) > coalesce(pk.s_vis, 0)),
             'classics_b', jsonb_build_object('total', coalesce(pk.c_total, 0), 'vis', coalesce(pk.c_vis, 0), 'priv', coalesce(pk.c_total, 0) > coalesce(pk.c_vis, 0)),
             'vert',       jsonb_build_object('total', pk.v_total, 'vis', pk.v_vis, 'priv', pk.v_total > pk.v_vis),
             'days',       jsonb_build_object('total', pk.d_total, 'vis', pk.d_vis, 'priv', pk.d_total > pk.d_vis),
             'peaksYr',    jsonb_build_object('total', pk.py_total, 'vis', pk.py_vis, 'priv', pk.py_total > pk.py_vis),
             'peaksLife',  jsonb_build_object('total', pk.pl_total, 'vis', pk.pl_vis, 'priv', pk.pl_total > pk.pl_vis),
             'sendsMo',    jsonb_build_object('total', coalesce(pk.sm_total, 0), 'vis', coalesce(pk.sm_vis, 0), 'priv', coalesce(pk.sm_total, 0) > coalesce(pk.sm_vis, 0)),
             'vertMo',     jsonb_build_object('total', pk.vm_total, 'vis', pk.vm_vis, 'priv', pk.vm_total > pk.vm_vis),
             'daysMo',     jsonb_build_object('total', pk.dm_total, 'vis', pk.dm_vis, 'priv', pk.dm_total > pk.dm_vis))) as j
      from per_key pk
  )
  select x.log_id, x.hidden, x.route_id, x.route_name, x.grade, x.area_name, x.date_climbed, x.tick_type, x.tier, x.disc,
         x.raw_disc, x.sent, x.recent, x.this_mo, x.classic, x.climb_ft, x.send_pts, x.onsight_pts, x.route_key, x.day_key, x.peak_key, x.summary
    from (
      -- the lines: only the logs this viewer may read (0599)
      select c.id as log_id, false as hidden, c.route_id, c.rname as route_name, c.rgrade as grade, c.aname as area_name,
             c.date_climbed, c.tick_type,
             case when c.tier = 'confirmed' then 'confirmed' when c.gps then 'gps' when c.tier = 'evidence' then 'photo' else 'self' end as tier,
             c.disc, c.raw_disc, c.is_sent as sent, c.recent, c.this_mo, c.classic, c.climb_ft::numeric as climb_ft,
             c.sp as send_pts, c.op as onsight_pts, c.route_id as route_key, c.date_climbed::text as day_key,
             case when c.is_summit then c.area_id end as peak_key, null::jsonb as summary,
             0 as o0, c.date_climbed as o1, c.created_at as o2
        from scored c where c.visible
      union all
      -- the summary: every board's number and what the visible lines add, from this same snapshot (0601)
      select null::uuid, true, null::text, null::text, null::text, null::text, null::date, null::text, null::text, null::text,
             null::text, null::boolean, null::boolean, null::boolean, null::boolean, null::numeric, null::numeric, null::numeric, null::text,
             null::text, null::text, coalesce((select j from summary), '{}'::jsonb),
             1, null::date, null::timestamptz
    ) x
   order by x.o0, x.o1 desc nulls last, x.o2 desc nulls last;
end $function$;

-- rank_grade(p_system text, p_num numeric) · may call: anon, authenticated, public, service_role
CREATE OR REPLACE FUNCTION public.rank_grade(p_system text, p_num numeric)
 RETURNS numeric
 LANGUAGE plpgsql
 IMMUTABLE
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  t numeric[]; i int; f numeric; x numeric;
begin
  if p_num is null then return 0; end if;
  if p_system = 'yds' then return greatest(0, least(20, p_num)); end if;
  -- index 1 holds the lowest grade of each table: VB (-1), WI0, M0
  if p_system = 'v' then
    t := array[9.5,10,10.75,11.25,11.75,12.25,12.5,12.75,13.25,13.5,13.75,14,14.25,14.5,14.75,15,15.25,15.5,15.75]; x := p_num + 1;
  elsif p_system = 'wi' then
    t := array[3,5,6,7.5,9,10.25,11.25,12.25,13]; x := p_num;
  elsif p_system = 'm' then
    t := array[4,6,7,8,9,10,10.75,11.5,12.25,12.75,13.25,13.75,14.25,14.75,15.25]; x := p_num;
  else
    return 0;
  end if;
  x := greatest(0, least(array_length(t, 1) - 1, x));
  i := floor(x)::int; f := x - i;
  if i + 2 > array_length(t, 1) then return t[i + 1]; end if;
  return t[i + 1] + (t[i + 2] - t[i + 1]) * f;
end $function$;

-- rankable_logs(p_users uuid[]) · may call: service_role
CREATE OR REPLACE FUNCTION public.rankable_logs(p_users uuid[])
 RETURNS TABLE(id uuid, user_id uuid, route_id text, date_climbed date, tick_type text, created_at timestamp with time zone, is_report boolean, tier text, nth_on_route bigint, gps boolean)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  with raw as (
    select l.id, l.user_id, l.route_id, l.date_climbed, l.tick_type, l.created_at,
           (coalesce(l.trip_report_visibility, '') in ('public', 'crew', 'friends')
            and (btrim(coalesce(l.notes, '')) <> '' or cardinality(coalesce(l.cond_tags, '{}')) > 0
                 or btrim(coalesce(l.beta, '')) <> '')) as is_report,
           l.partners, l.photo_taken_on, l.photo_near_route, l.photo_hash, l.gpx_track,
           coalesce(ro.lat, ra.lat) as rlat, coalesce(ro.lng, ra.lng) as rlng
      from climb_logs l
      join routes ro on ro.id = l.route_id
      join areas ra on ra.id = ro.area_id
     where l.user_id = any(p_users)
       and l.date_climbed is not null
       and l.date_climbed <= current_date + 1
       and l.moderation = 'visible'
       and private.is_active_user(l.user_id)
       and not exists (select 1 from climb_log_confirmations c
                        where c.log_id = l.id and c.verdict = 'denied' and c.partner_id = any(l.partners))
  ),
  good_conf as (
    select c.log_id, r.user_id as author, c.partner_id, r.date_climbed
      from raw r
      join climb_log_confirmations c on c.log_id = r.id
     where c.verdict = 'confirmed'
       and c.partner_id = any(r.partners) and c.partner_id <> r.user_id
       and exists (select 1 from verification_records v
                    where v.user_id = c.partner_id and v.verification_type = 'email' and v.status = 'verified')
       and exists (select 1 from connections cn where cn.status = 'accepted'
                    and ((cn.requester = r.user_id and cn.addressee = c.partner_id)
                      or (cn.addressee = r.user_id and cn.requester = c.partner_id)))
       and not exists (select 1 from blocked_users b
                        where (b.blocker = r.user_id and b.blocked = c.partner_id)
                           or (b.blocker = c.partner_id and b.blocked = r.user_id))
  ),
  -- Any one partner backs at most 12 of your climbs a calendar year.
  capped_conf as (
    select g.log_id,
           row_number() over (partition by g.author, g.partner_id, extract(year from g.date_climbed)
                              order by g.date_climbed, g.log_id) as nth
      from good_conf g
  ),
  backed as (
    select r.*,
           exists (select 1 from capped_conf cc where cc.log_id = r.id and cc.nth <= 12) as conf,
           (r.photo_taken_on between r.date_climbed - 1 and r.date_climbed + 1
            and r.photo_near_route is not false
            and photo_is_first_use(r.id, r.photo_hash)) as photo_ok
      from raw r
  ),
  tiered as (
    select b.*,
           -- the track test runs once, and only where no partner already backs the log
           (not b.conf and b.gpx_track is not null
            and log_track_backs_climb(b.gpx_track, b.date_climbed, b.rlat, b.rlng)) as gps_ok
      from backed b
  ),
  tiered2 as (
    select t.*,
           case when t.conf then 'confirmed' when t.photo_ok or t.gps_ok then 'evidence' else 'self' end as tier
      from tiered t
  ),
  one_a_day as (
    select t.*,
           row_number() over (partition by t.user_id, t.route_id, t.date_climbed
                              order by case when t.conf then 0 when t.gps_ok then 1 when t.photo_ok then 2 else 3 end,
                                       t.created_at, t.id) as rn_day
      from tiered2 t
  ),
  deduped as (
    select d.*,
           row_number() over (partition by d.user_id, d.date_climbed order by d.created_at, d.id) as rn_cap,
           row_number() over (partition by d.user_id, d.route_id order by d.date_climbed, d.created_at, d.id) as nth
      from one_a_day d where d.rn_day = 1
  )
  select x.id, x.user_id, x.route_id, x.date_climbed, x.tick_type, x.created_at,
         x.is_report, x.tier, x.nth, x.gps_ok
    from deduped x where x.rn_cap <= 30;
$function$;

-- record_route_view(p_route text, p_device text) · may call: anon, authenticated, service_role
CREATE OR REPLACE FUNCTION public.record_route_view(p_route text, p_device text DEFAULT NULL::text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare v text;
begin
  if p_route is null or length(p_route) > 200 then return; end if;
  if auth.uid() is not null then
    v := md5('u:' || auth.uid()::text);
  elsif p_device is not null and length(p_device) between 16 and 64 then
    v := md5('d:' || p_device);
  else
    return;
  end if;
  insert into route_views (route_id, visitor)
  select p_route, v where exists (select 1 from routes r where r.id = p_route)
  on conflict do nothing;
end;
$function$;

-- refresh_route_duplicate_names() · may call: service_role
CREATE OR REPLACE FUNCTION public.refresh_route_duplicate_names()
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
begin
  refresh materialized view concurrently route_duplicate_names;
end $function$;

-- refresh_route_stars(p_route_id text) · may call: service_role
CREATE OR REPLACE FUNCTION public.refresh_route_stars(p_route_id text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
begin
  if p_route_id is null then return; end if;
  update routes set stars = (select s.stars from route_star_summary(p_route_id) s)
   where id = p_route_id and stars is distinct from (select s.stars from route_star_summary(p_route_id) s);
end;
$function$;

-- refuse_bucket_copy_area() · may call: anon, authenticated, public, service_role
CREATE OR REPLACE FUNCTION public.refuse_bucket_copy_area()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare st ltree; item text; k text; twin text; hits text[] := '{}';
begin
  if coalesce(current_setting('catalog.allow_duplicate', true), '') = 'on' then return new; end if;
  if tg_op = 'UPDATE' and new.name is not distinct from old.name
                      and new.parent_id is not distinct from old.parent_id then return new; end if;
  if new.name !~ '\(' then return new; end if;
  select subpath(path, 0, 2) into st from areas where id = new.parent_id;
  if st is null or nlevel(st) < 2 then return new; end if;

  for item in select btrim(x) from regexp_split_to_table(substring(new.name from '\(([^)]*)\)'), '\s*(?:,|/|&|\mand\M)\s*', 'i') x loop
    continue when item ~* '^etc\.?$';
    continue when not exists (
      select 1 from unnest(string_to_array(search_canon(item), ' ')) w
       where w <> '' and w not in ('n', 's', 'e', 'w', 'ne', 'nw', 'se', 'sw', 'north', 'south', 'east', 'west',
                                   'northeast', 'northwest', 'southeast', 'southwest', 'face', 'faces', 'side',
                                   'sides', 'wall', 'walls', 'end', 'upper', 'lower'));
    k := catalog_key(item);
    continue when length(k) < 4;
    twin := null;
    select a.id into twin from areas a
     where catalog_key(a.name) = k
       and a.path <@ st and a.id <> new.id and (new.path is null or not a.path <@ new.path)
     limit 1;
    if twin is null then
      select a.id into twin from areas a
       where replace(catalog_key(a.name), ' ', '') = replace(k, ' ', '')
         and a.path <@ st and a.id <> new.id and (new.path is null or not a.path <@ new.path)
       limit 1;
    end if;
    if twin is not null then hits := hits || (item || ' = ' || twin); end if;
  end loop;

  if cardinality(hits) >= 2 then
    raise exception 'area "%" (under %) lists places already filed in this state: %',
      new.name, new.parent_id, array_to_string(hits, ', ')
      using hint = 'File its climbs under those areas instead. If this really is a different place: set local catalog.allow_duplicate = ''on''.';
  end if;
  return new;
end $function$;

-- refuse_duplicate_area() · may call: anon, authenticated, public, service_role
CREATE OR REPLACE FUNCTION public.refuse_duplicate_area()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare hit record; st ltree;
begin
  if coalesce(current_setting('catalog.allow_duplicate', true), '') = 'on' then return new; end if;
  if tg_op = 'UPDATE' and new.name is not distinct from old.name
                      and new.parent_id is not distinct from old.parent_id then return new; end if;
  select subpath(path, 0, 2) into st from areas where id = new.parent_id;
  if st is null or nlevel(st) < 2 then return new; end if;

  -- a same-named SIBLING, coordinate or not (0384)
  select a.id, catalog_breadcrumb(a.path) bc, null::numeric km into hit
    from areas a
   where a.parent_id = new.parent_id
     and a.id <> new.id
     and length(catalog_sibling_key(new.name)) >= 3
     and catalog_sibling_key(a.name) = catalog_sibling_key(new.name)
   limit 1;

  if hit.id is null and new.lat is not null and new.lng is not null then
    select a.id, catalog_breadcrumb(a.path) bc, round(catalog_km(new.lat, new.lng, a.lat, a.lng)::numeric, 2) km into hit
      from areas a
     where a.path <@ st
       and a.id <> new.id
       and catalog_key(a.name) = catalog_key(new.name)
       and a.lat between new.lat - 0.02 and new.lat + 0.02
       and catalog_km(new.lat, new.lng, a.lat, a.lng) <= 1.5
     order by catalog_km(new.lat, new.lng, a.lat, a.lng) limit 1;
  elsif hit.id is null then
    select a.id, catalog_breadcrumb(a.path) bc, null::numeric km into hit
      from areas a
     where a.path <@ st
       and a.id <> new.id
       and a.area_type = 'peak'
       and search_canon(a.name) = search_canon(new.name)
     limit 1;
  end if;

  if hit.id is not null then
    raise exception 'area "%" (under %) already exists as % — % %',
      new.name, new.parent_id, hit.id, hit.bc, coalesce('(' || hit.km || ' km away)', '')
      using hint = 'Add routes to the existing area. If this really is a different place: set local catalog.allow_duplicate = ''on''.';
  end if;
  return new;
end $function$;

-- refuse_duplicate_route() · may call: anon, authenticated, public, service_role
CREATE OR REPLACE FUNCTION public.refuse_duplicate_route()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare hit record; t record; k text;
begin
  if coalesce(current_setting('catalog.allow_duplicate', true), '') = 'on' then return new; end if;
  if tg_op = 'UPDATE' and new.name is not distinct from old.name
                      and new.area_id is not distinct from old.area_id then return new; end if;
  if new.area_id is null or route_name_is_placeholder(new.name) then return new; end if;
  select a.id, a.name, a.lat, a.lng, subpath(a.path, 0, 2) st into t from areas a where a.id = new.area_id;
  if t.id is null or nlevel(t.st) < 2 then return new; end if;
  k := route_name_key(new.name);

  select r.id, catalog_breadcrumb(a.path) || ' › ' || r.name bc into hit
    from areas a
    join routes r on r.area_id = a.id
   where a.path <@ t.st
     and (a.id = t.id
          or (catalog_key(a.name) = catalog_key(t.name)
              and (t.lat is null or a.lat is null or catalog_km(t.lat, t.lng, a.lat, a.lng) <= 5))
          or (t.lat is not null and a.lat between t.lat - 0.005 and t.lat + 0.005
              and catalog_km(t.lat, t.lng, a.lat, a.lng) <= 0.3))
     and route_name_key(r.name) = k
     and r.id <> new.id
     and not route_name_is_placeholder(r.name)
   limit 1;

  if hit.id is not null then
    raise exception 'route "%" (into %) already exists as % — %', new.name, new.area_id, hit.id, hit.bc
      using hint = 'Fill the existing route''s blank columns instead. If this really is a different climb: set local catalog.allow_duplicate = ''on''.';
  end if;
  return new;
end $function$;

-- region_of_place(loc text) · may call: anon, authenticated, public, service_role
CREATE OR REPLACE FUNCTION public.region_of_place(loc text)
 RETURNS text
 LANGUAGE plpgsql
 IMMUTABLE PARALLEL SAFE
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  l text := btrim(coalesce(loc, ''), E' \t\n\r');
  tail text;
  hit text;
begin
  if l = '' then return null; end if;
  tail := btrim(regexp_replace(l, '^.*,', ''), E' \t\n\r');
  if tail ~ '^[A-Z]{2}$' then
    select r.name into hit from public.place_regions() r where r.abbr = tail;
    if hit is not null then return hit; end if;
  end if;
  select r.name into hit from public.place_regions() r where lower(r.name) = lower(tail) limit 1;
  if hit is not null then return hit; end if;
  select r.name into hit from public.place_regions() r
   where lower(l) ~ ('(^|[^a-z])' || lower(r.name) || '($|[^a-z])')
   order by length(r.name) desc, r.ord limit 1;
  return hit;
end;
$function$;

-- reject_field_contribution(p_id uuid, p_reason text, p_also uuid[], p_strike boolean) · may call: authenticated, service_role
CREATE OR REPLACE FUNCTION public.reject_field_contribution(p_id uuid, p_reason text, p_also uuid[] DEFAULT '{}'::uuid[], p_strike boolean DEFAULT NULL::boolean)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  uid uuid := auth.uid();
  c   contributions%rowtype;
  ids uuid[];
  who uuid;
  r   record;
  v_reason text := nullif(btrim(coalesce(p_reason, '')), '');
  is_area boolean;
  place text;
  flabel text;
  strike boolean;
begin
  if not can_review(uid) then raise exception 'only ClimbMatch Safety can turn down a route edit' using errcode = '42501'; end if;  -- 0530: a reviewer too
  if v_reason is null or length(v_reason) < 10 then raise exception 'give the reason the climber will be shown (at least 10 characters)'; end if;
  select * into c from contributions where id = p_id for update;
  if not found then raise exception 'no contribution with id %', p_id; end if;
  if c.kind <> 'field' then raise exception 'contribution % is not a field edit', p_id; end if;
  if c.status <> 'pending' then raise exception 'contribution % is already %', p_id, c.status; end if;
  is_area := c.area_id is not null and c.route_id is null;

  select coalesce(array_agg(x.id), '{}') into ids
    from contributions x
   where x.id = any (coalesce(p_also, '{}')) and x.id <> c.id and x.status = 'pending'
     and x.kind = 'field' and x.route_id is not distinct from c.route_id and x.area_id is not distinct from c.area_id and x.field is not distinct from c.field;
  ids := array_prepend(c.id, ids);
  -- 0641: with no choice made, a strike only when NO row of the call corrects a locked detail (one call
  -- strikes every author alike, so a marked row among them makes the whole call strike-free).
  strike := coalesce(p_strike, not exists (select 1 from contributions x where x.id = any (ids) and x.challenges_lock));

  update contributions
     set status = 'rejected', reviewed_by = uid, reviewed_at = now(), review_note = left(v_reason, 2000)
   where id = any (ids);

  place  := case when is_area then coalesce((select name from areas where id = c.area_id), 'an area')
                 else coalesce((select name from routes where id = c.route_id), 'a route') end;
  flabel := case when is_area then area_field_label(c.field)
                 else coalesce((select label from contribution_fields where form_key = c.field), c.field) end;

  for r in select x.id, x.contributor from contributions x where x.id = any (ids) loop
    insert into moderation_actions (actor, action, target_kind, target_id, target_owner, note)
    values (uid, 'reject_contribution', 'contribution', r.id::text, _contributor_uuid(r.contributor),
            coalesce(c.route_id, c.area_id, '') || '/' || coalesce(c.field, '') || ': ' || v_reason);
  end loop;
  for who in select distinct _contributor_uuid(x.contributor) from contributions x where x.id = any (ids) loop
    perform _notify(who, 'contribution_rejected', case when is_area then 'An area edit of yours was turned down' else 'A route edit of yours was turned down' end,
      'Your edit to ' || flabel || ' on ' || place || ' was checked and not applied.' ||
      case when strike then '' else ' This is not a strike.' end || ' Reason: ' || v_reason,
      case when is_area then jsonb_build_object('area', c.area_id, 'field', c.field, 'contribution', c.id)
           else jsonb_build_object('route', c.route_id, 'field', c.field, 'contribution', c.id) end);
    if strike then perform _add_contribution_strike(who, v_reason, c.id); end if;
  end loop;
end;
$function$;

-- reject_new_route(p_contribution_id uuid, p_note text, p_strike boolean) · may call: authenticated, service_role
CREATE OR REPLACE FUNCTION public.reject_new_route(p_contribution_id uuid, p_note text DEFAULT NULL::text, p_strike boolean DEFAULT true)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  uid uuid := auth.uid();
  c   contributions%rowtype;
  who uuid;
  v_reason text := nullif(btrim(coalesce(p_note, '')), '');
begin
  if not is_admin(uid) then
    raise exception 'only an admin can reject a route proposal' using errcode = '42501';
  end if;
  if v_reason is null or length(v_reason) < 10 then
    raise exception 'give the reason the climber will be shown (at least 10 characters)';
  end if;
  select * into c from contributions where id = p_contribution_id for update;
  if not found then
    raise exception 'no contribution with id %', p_contribution_id;
  end if;
  if c.kind not in ('new_route', 'new_area') then
    raise exception 'contribution % is kind %, not a proposed climb or area', p_contribution_id, c.kind;
  end if;
  if c.status <> 'pending' then
    raise exception 'contribution % is already %', p_contribution_id, c.status;
  end if;

  update contributions
     set status = 'rejected', reviewed_by = uid, reviewed_at = now(), review_note = left(v_reason, 2000)
   where id = p_contribution_id;

  who := _contributor_uuid(c.contributor);
  insert into moderation_actions (actor, action, target_kind, target_id, target_owner, note)
  values (uid, 'reject_contribution', 'contribution', c.id::text, who,
          c.kind || ' ' || coalesce(c.value->>'name', '') || ': ' || v_reason || case when p_strike then '' else ' (no strike)' end);
  if p_strike and who is not null then
    perform _add_contribution_strike(who, v_reason, c.id);
  end if;
end;
$function$;

-- reliability_of_users(p_ids uuid[]) · may call: authenticated, service_role
CREATE OR REPLACE FUNCTION public.reliability_of_users(p_ids uuid[])
 RETURNS TABLE(id uuid, trips integer, on_time integer, late integer, cancelled_early integer, cancelled_late integer, no_show integer)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  with ids as (select distinct u from unnest(p_ids[1:200]) u),
  rep as (
    select r.about_id, r.trip_crew, r.trip_date, r.outcome,
           case r.outcome when 'on_time' then 5 when 'cancelled_early' then 4 when 'late' then 3 when 'cancelled_late' then 2 else 1 end as rank
      from public.crew_trip_reports r
     where r.about_id in (select u from ids)
       and public.crew_trip_report_revealed(r)
       and not exists (select 1 from public.crew_trip_replies y where y.trip_crew = r.trip_crew and y.trip_date = r.trip_date
                        and y.reporter_id = r.reporter_id and y.about_id = r.about_id and y.outcome = r.outcome and y.reply = 'was_there')
  ),
  -- For each subject's trip: of the OTHER crewmates who filed anything for it, how many said it was called off.
  filers as (
    select s.about_id, s.trip_crew, s.trip_date,
           count(distinct f.reporter_id) filter (where f.reporter_id <> s.about_id) as n_filers,
           count(distinct f.reporter_id) filter (where f.reporter_id <> s.about_id and f.about_id is null) as n_called_off
      from (select distinct about_id, trip_crew, trip_date from rep) s
      join public.crew_trip_reports f on f.trip_crew = s.trip_crew and f.trip_date = s.trip_date
     group by s.about_id, s.trip_crew, s.trip_date
  ),
  kept as (
    select rep.* from rep join filers fl using (about_id, trip_crew, trip_date)
     where not (fl.n_called_off >= 1 and fl.n_called_off * 2 >= fl.n_filers)
  ),
  trip as (select distinct on (about_id, trip_crew, trip_date) about_id, outcome from kept order by about_id, trip_crew, trip_date, rank desc)
  select ids.u,
         coalesce((select count(*) from trip t where t.about_id = ids.u), 0)::integer,
         coalesce((select count(*) from trip t where t.about_id = ids.u and t.outcome = 'on_time'), 0)::integer,
         coalesce((select count(*) from trip t where t.about_id = ids.u and t.outcome = 'late'), 0)::integer,
         coalesce((select count(*) from trip t where t.about_id = ids.u and t.outcome = 'cancelled_early'), 0)::integer,
         coalesce((select count(*) from trip t where t.about_id = ids.u and t.outcome = 'cancelled_late'), 0)::integer,
         coalesce((select count(*) from trip t where t.about_id = ids.u and t.outcome = 'no_show'), 0)::integer
    from ids
   where exists (select 1 from public.profiles p where p.id = ids.u);
$function$;

-- remove_crew_gear_item(p_crew_id uuid, p_item text) · may call: authenticated, service_role
CREATE OR REPLACE FUNCTION public.remove_crew_gear_item(p_crew_id uuid, p_item text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
begin
  if auth.uid() is null then raise exception 'sign in to coordinate gear'; end if;
  if p_item is null or length(trim(p_item)) = 0 or length(p_item) > 80 then
    raise exception 'a gear item must be 1-80 characters'; end if;
  if not exists (select 1 from crew_members m, unnest(m.gear_extras) g
                  where m.crew_id = p_crew_id and m.user_id = auth.uid() and m.status in ('confirmed','pending')
                    and lower(g) = lower(p_item)) then
    raise exception 'only a climber who added that item can remove it'; end if;
  update crew_members
     set gear_extras = array(select g from unnest(gear_extras) with ordinality u(g, i) where lower(g) <> lower(p_item) order by i),
         gear_claims = array(select g from unnest(gear_claims) with ordinality u(g, i) where lower(g) <> lower(p_item) order by i),
         gear_counts = gear_counts - lower(p_item),
         gear_wanted = gear_wanted - lower(p_item)
   where crew_id = p_crew_id
     and (exists (select 1 from unnest(gear_extras || gear_claims) g where lower(g) = lower(p_item))
          or gear_counts ? lower(p_item) or gear_wanted ? lower(p_item));
end;
$function$;

-- remove_group_comment(cid uuid) · may call: authenticated, service_role
CREATE OR REPLACE FUNCTION public.remove_group_comment(cid uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare t text; gid uuid;
begin
  select c.target_id into t from comments c where c.id = cid;
  if t like 'gp\_%' then
    select p.group_id into gid from group_posts p where p.id::text = substr(t, 4);
  elsif t like 'ge\_%' then
    select e.group_id into gid from group_events e where e.id::text = substr(t, 4);
  else
    raise exception 'That is not a comment in a group' using errcode = '42501';
  end if;
  if gid is null or not is_group_manager(gid) then
    raise exception 'Only the group''s organizer or a moderator can remove this comment' using errcode = '42501';
  end if;
  update comments set deleted = true, text = '' where id = cid;
end $function$;

-- reply_to_trip_report(p_report uuid, p_reply text, p_note text) · may call: authenticated, service_role
CREATE OR REPLACE FUNCTION public.reply_to_trip_report(p_report uuid, p_reply text, p_note text)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare me uuid := auth.uid(); r public.crew_trip_reports; n text := nullif(btrim(coalesce(p_note,'')), '');
begin
  if auth.uid() is not null and not public.is_active_user(auth.uid()) then
    raise exception 'This account cannot post right now.' using errcode = '42501';
  end if;
  if me is null then raise exception 'sign in first' using errcode = '42501'; end if;
  select * into r from public.crew_trip_reports where id = p_report;
  if r.id is null or r.about_id is distinct from me or not public.crew_trip_report_revealed(r) then
    raise exception 'there is no such report about you' using errcode = '42501';
  end if;
  if r.outcome = 'on_time' then raise exception 'there is nothing to answer in an on-time report' using errcode = '22023'; end if;
  if r.updated_at < now() - interval '37 days' then raise exception 'replies close 30 days after a report is shown to you' using errcode = '22023'; end if;
  if p_reply not in ('was_there','note') then raise exception 'unknown reply %', p_reply using errcode = '22023'; end if;
  -- One reply per answer (0525): answering another answer never touches this one, and a dispute stays a dispute.
  insert into public.crew_trip_replies (report_id, trip_crew, trip_date, reporter_id, about_id, outcome, reply, note)
  values (r.id, r.trip_crew, r.trip_date, r.reporter_id, r.about_id, r.outcome, p_reply, n)
  on conflict (trip_crew, trip_date, reporter_id, about_id, outcome) do update set
    report_id = excluded.report_id,
    reply = case when public.crew_trip_replies.reply = 'was_there' then 'was_there' else excluded.reply end,
    note = coalesce(excluded.note, public.crew_trip_replies.note), created_at = now();
  return true;
end $function$;

-- report_content(p_kind text, p_id text, p_reason text, p_detail text) · may call: authenticated, service_role
CREATE OR REPLACE FUNCTION public.report_content(p_kind text, p_id text, p_reason text, p_detail text DEFAULT NULL::text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  uid        uuid := auth.uid();
  v_author   uuid;
  v_text     text;
  v_media    jsonb;
  v_name     text;
  v_id       uuid;
  v_reporters int;
  v_state    text;
begin
  if uid is null then
    raise exception 'sign in to report content' using errcode = '42501';
  end if;
  if p_reason is null or length(btrim(p_reason)) = 0 then
    raise exception 'choose a reason for the report';
  end if;
  if (select count(*) from user_reports where reporter = uid and created_at > now() - interval '1 day') >= 30 then
    raise exception 'you have filed a lot of reports today — try again tomorrow';
  end if;

  if p_kind = 'message' then
    select m.sender_id, m.body, case when coalesce(m.image_url, '') = '' and coalesce(m.video_path, '') = '' then null
                else (case when coalesce(m.image_url, '') = '' then '[]'::jsonb else jsonb_build_array(m.image_url) end)
                  || (case when coalesce(m.video_path, '') = '' then '[]'::jsonb else jsonb_build_array('chat-videos/' || m.video_path) end) end
      into v_author, v_text, v_media
      from messages m
     where m.id::text = p_id and (m.sender_id = uid or m.recipient_id = uid);
  elsif p_kind = 'crew_message' then
    select cm.user_id, cm.body, case when coalesce(cm.image_url, '') = '' and coalesce(cm.video_path, '') = '' then null
                else (case when coalesce(cm.image_url, '') = '' then '[]'::jsonb else jsonb_build_array(cm.image_url) end)
                  || (case when coalesce(cm.video_path, '') = '' then '[]'::jsonb else jsonb_build_array('chat-videos/' || cm.video_path) end) end
      into v_author, v_text, v_media
      from crews_messages cm
     where cm.id::text = p_id
       and (exists (select 1 from crew_members m where m.crew_id = cm.crew_id and m.user_id = uid and m.status = 'confirmed')
            or exists (select 1 from crews c where c.id = cm.crew_id and c.created_by = uid));
  elsif p_kind = 'group_post' then
    select p.author, p.body, p.photos into v_author, v_text, v_media
      from group_posts p where p.id::text = p_id and is_group_member(p.group_id);
  elsif p_kind = 'group_event' then
    select e.host, concat_ws(E'\n', e.title, e.descr, e.location), null into v_author, v_text, v_media
      from group_events e where e.id::text = p_id and (is_group_member(e.group_id) or is_invited_to_group_event(e.id));
  elsif p_kind = 'comment' then
    select c.user_id, c.text, null into v_author, v_text, v_media
      from comments c where c.id::text = p_id and not c.deleted and comment_target_readable(c.target_id);
  elsif p_kind = 'trip_report' then
    select l.user_id, concat_ws(E'\n', l.notes, l.beta, l.gear_beta, l.road_note, l.outcome_note, l.sun_note), l.photos
      into v_author, v_text, v_media
      from climb_logs l
     where l.id::text = p_id
       and (l.user_id = uid or l.trip_report_visibility = 'public'
            or (l.trip_report_visibility = 'crew'
                and l.crew_id in (select cm.crew_id from crew_members cm where cm.user_id = uid and cm.status = 'confirmed'))
            or (l.trip_report_visibility = 'friends' and are_friends(uid, l.user_id)));
  elsif p_kind = 'group' then
    select g.created_by, concat_ws(E'\n', g.name, g.blurb, g.location), null into v_author, v_text, v_media
      from groups g where g.id::text = p_id and (g.visibility = 'public' or is_group_member(g.id) or is_group_invited(g.id));
  elsif p_kind = 'topo' then
    select t.created_by, concat_ws(E'\n', t.alt, t.photographer, t.caption), jsonb_build_array(t.storage_path) into v_author, v_text, v_media
      from topos t where t.id::text = p_id;
  elsif p_kind = 'topo_line' then
    select l.created_by, screening_text('topo_line', to_jsonb(l)), jsonb_build_array(t.storage_path) into v_author, v_text, v_media
      from topo_lines l join topos t on t.id = l.topo_id where l.id::text = p_id;
  elsif p_kind = 'list' then
    select l.user_id, concat_ws(E'\n', l.name, l.description), null into v_author, v_text, v_media
      from user_lists l where l.id::text = p_id and (l.shared or l.user_id = uid);
  elsif p_kind = 'profile' then
    select pr.id, concat_ws(E'\n', pr.name, '@' || pr.username, pr.bio, pr.location),
           (case when coalesce(pr.avatar, '') = '' then '[]'::jsonb else jsonb_build_array(pr.avatar) end)
             || coalesce(to_jsonb(pr.photos), '[]'::jsonb)
      into v_author, v_text, v_media
      from profiles pr where pr.id::text = p_id and not profile_owner_blocked_me(pr.id);
  elsif p_kind = 'vouch' then
    -- Reportable by the climber it is about, and by anyone it is shown to. Its own voucher always finds it, so that the
    -- answer they get is "you cannot report your own content" whether or not it was hidden: "not available" for a
    -- vouch their own list calls fine would tell them it was.
    select v.from_id,
           concat_ws(E'\n',
             coalesce(public.try_jsonb(v.reason) ->> 'text', case when public.try_jsonb(v.reason) is null then v.reason end),
             'Climb named: ' || nullif(public.try_jsonb(v.reason) ->> 'route', ''),
             'Ratings: ' || nullif((public.try_jsonb(v.reason) -> 'ratings')::text, '{}'),
             'Skills: ' || nullif((public.try_jsonb(v.reason) -> 'skills')::text, '[]'),
             case when (public.try_jsonb(v.reason) ->> 'wouldClimbAgain') = 'true' then 'Would climb again' end),
           null
      into v_author, v_text, v_media
      from vouches v
     where v.id::text = p_id and (v.to_id = uid or v.from_id = uid or private.vouch_shown(v));
  else
    raise exception 'unknown kind of content: %', p_kind;
  end if;

  if v_author is null then
    raise exception 'that content is not available to report' using errcode = 'P0002';
  end if;
  if v_author = uid then
    raise exception 'you cannot report your own content';
  end if;

  select case when pr.show_name and coalesce(pr.name, '') <> '' then pr.name
              when coalesce(pr.username, '') <> '' then '@' || pr.username
              else 'A climber' end
    into v_name from profiles pr where pr.id = v_author;

  insert into user_reports (reporter, reported_id, reported_name, reason, detail, status,
                            target_kind, target_id, snapshot, snapshot_media, snapshot_at)
  values (uid, v_author::text, coalesce(v_name, 'A climber'), left(btrim(p_reason), 120),
          nullif(left(btrim(coalesce(p_detail, '')), 2000), ''), 'open',
          p_kind, p_id, left(v_text, 8000), v_media, now())
  on conflict (reporter, target_kind, target_id) where target_kind is not null and reporter is not null
  do update set reason = excluded.reason, detail = coalesce(excluded.detail, user_reports.detail),
                status = 'open', snapshot = excluded.snapshot, snapshot_media = excluded.snapshot_media,
                snapshot_at = excluded.snapshot_at, created_at = now()
  returning id into v_id;

  if p_kind <> 'profile' then
    select count(distinct reporter) into v_reporters
      from user_reports where target_kind = p_kind and target_id = p_id and status in ('open', 'reviewing');
    if v_reporters >= 3 then
      v_state := case
        when p_kind = 'message'      then (select moderation from messages       where id::text = p_id)
        when p_kind = 'crew_message' then (select moderation from crews_messages where id::text = p_id)
        when p_kind = 'group_post'   then (select moderation from group_posts    where id::text = p_id)
        when p_kind = 'group_event'  then (select moderation from group_events   where id::text = p_id)
        when p_kind = 'comment'      then (select moderation from comments       where id::text = p_id)
        when p_kind = 'trip_report'  then (select moderation from climb_logs     where id::text = p_id)
        when p_kind = 'group'        then (select moderation from groups         where id::text = p_id)
        when p_kind = 'topo'         then (select moderation from topos          where id::text = p_id)
        when p_kind = 'topo_line'    then (select moderation from topo_lines     where id::text = p_id)
        when p_kind = 'list'         then (select moderation from user_lists     where id::text = p_id)
        when p_kind = 'vouch'        then (select moderation from vouches        where id::text = p_id)
      end;
      if v_state = 'visible' then
        perform _set_content_moderation(p_kind, p_id, 'held');
        insert into moderation_actions (actor, action, target_kind, target_id, target_owner, report_id, note)
        values (null, 'auto_hold', p_kind, p_id, v_author, v_id, v_reporters || ' climbers reported it');
      end if;
    end if;
  end if;
  return v_id;
end;
$function$;

-- request_to_join_group(gid uuid, answers jsonb) · may call: authenticated, service_role
CREATE OR REPLACE FUNCTION public.request_to_join_group(gid uuid, answers jsonb DEFAULT '[]'::jsonb)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
begin
  if (select policy from groups where id = gid) = 'open' then
    raise exception 'This group is open to all — join it directly' using errcode = 'P0001';
  end if;
  perform join_group(gid, answers, false);
end $function$;

-- resolve_area_placement(p_contribution_id uuid, p_status text, p_note text) · may call: authenticated, service_role
CREATE OR REPLACE FUNCTION public.resolve_area_placement(p_contribution_id uuid, p_status text, p_note text DEFAULT NULL::text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare c contributions;
begin
  if not is_admin(auth.uid()) then
    raise exception 'only an admin can resolve an area placement claim';
  end if;
  if p_status not in ('approved', 'rejected') then
    raise exception 'a placement claim resolves as approved (moved) or rejected (already right), not %', p_status;
  end if;
  select * into c from contributions where id = p_contribution_id;
  if c.id is null then
    raise exception 'no contribution with id %', p_contribution_id;
  end if;
  if c.kind <> 'area_placement' then
    raise exception 'contribution % is not an area placement claim', p_contribution_id;
  end if;
  if c.status <> 'pending' then
    raise exception 'contribution % is already %', p_contribution_id, c.status;
  end if;
  update contributions
     set status = p_status, reviewed_by = auth.uid(), reviewed_at = now(),
         review_note = nullif(btrim(coalesce(p_note, '')), '')
   where id = p_contribution_id;
end $function$;

-- resolve_area_warning(p_contribution_id uuid, p_status text, p_note text) · may call: authenticated, service_role
CREATE OR REPLACE FUNCTION public.resolve_area_warning(p_contribution_id uuid, p_status text, p_note text DEFAULT NULL::text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  c contributions;
  who uuid;
  aname text;
  note text := nullif(btrim(coalesce(p_note, '')), '');
begin
  if not is_admin(auth.uid()) then
    raise exception 'only an admin can resolve an area warning';
  end if;
  if p_status not in ('approved', 'rejected') then
    raise exception 'an area warning resolves as approved (kept up) or rejected (taken down), not %', p_status;
  end if;
  select * into c from contributions where id = p_contribution_id for update;
  if c.id is null then
    raise exception 'no contribution with id %', p_contribution_id;
  end if;
  if c.kind <> 'area_warning' then
    raise exception 'contribution % is not an area warning', p_contribution_id;
  end if;
  if c.status <> 'pending' then
    raise exception 'contribution % is already %', p_contribution_id, c.status;
  end if;

  update contributions
     set status = p_status, reviewed_by = auth.uid(), reviewed_at = now(), review_note = note
   where id = p_contribution_id;

  -- Tell the raiser. contributor is text; an old anonymous row has no one to tell.
  who := _contributor_uuid(c.contributor);
  if who is not null and exists (select 1 from profiles where id = who) then
    select name into aname from areas where id = c.area_id;
    if p_status = 'approved' then
      perform _notify(who, 'contribution_approved',
        'Your warning stays up: ' || coalesce(aname, 'the area you warned about'),
        'It was reviewed and shows until its end date.',
        jsonb_build_object('area', c.area_id));
    else
      perform _notify(who, 'contribution_rejected',
        'Your warning was taken down: ' || coalesce(aname, 'that area'),
        case when note is null then null else 'Reason: ' || note end,
        jsonb_build_object('area', c.area_id));
    end if;
  end if;
end $function$;

-- resolve_base_pin_hold(p_id bigint, p_apply boolean) · may call: authenticated, service_role
CREATE OR REPLACE FUNCTION public.resolve_base_pin_hold(p_id bigint, p_apply boolean)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  uid   uuid := auth.uid();
  h     record;
  top   record;
  total integer;
  wps   jsonb;
  idx   integer := null;
  i     integer := 0;
  wp    jsonb;
  old   jsonb := null;
  d     double precision := null;
begin
  if uid is null or not is_admin(uid) then
    raise exception 'only ClimbMatch Safety can decide a held base pin' using errcode = '42501';
  end if;
  select * into h from route_base_pin_changes where id = p_id and action = 'held' for update;
  if not found then raise exception 'no held base pin %', p_id; end if;
  if h.resolved_at is not null then raise exception 'that held base pin was already decided (%)', h.resolution; end if;

  if not p_apply then
    update route_base_pin_changes set resolved_at = now(), resolved_by = uid, resolution = 'kept'
     where route_id = h.route_id and action = 'held' and resolved_at is null;
    return 'kept';
  end if;

  -- The evidence must still stand: the route's top spot confirmed, and where the hold says.
  select * into top from route_base_spots(h.route_id) limit 1;
  if not found or not top.confirmed then
    raise exception 'the check-ins no longer confirm a spot on this route — reload the desk';
  end if;
  if base_checkin_dist_m(top.lat, top.lng, h.lat, h.lng) > 25 then
    raise exception 'the confirmed spot has moved since this was held — reload the desk';
  end if;
  select count(*) into total from route_base_checkins where route_id = h.route_id;

  select waypoints into wps from routes where id = h.route_id for update;
  if not found then raise exception 'route % no longer exists', h.route_id; end if;
  if wps is null or jsonb_typeof(wps) <> 'array' then wps := '[]'::jsonb; end if;
  for wp in select * from jsonb_array_elements(wps) loop
    if route_base_wp_type(wp->>'type') then idx := i; old := wp; exit; end if;
    i := i + 1;
  end loop;
  if old is not null and (old->>'lat') ~ '^-?[0-9]+(\.[0-9]+)?$' and (old->>'lng') ~ '^-?[0-9]+(\.[0-9]+)?$' then
    d := base_checkin_dist_m(top.lat, top.lng, (old->>'lat')::double precision, (old->>'lng')::double precision);
  end if;

  if idx is null then
    wps := wps || jsonb_build_array(jsonb_build_object('type', 'Base', 'name', 'Base of the climb',
             'lat', top.lat, 'lng', top.lng, 'distMi', null, 'checkedIn', top.n));
  else
    -- More than 200 m away, so the stored height described the old spot: drop it (the ledger keeps it).
    wp := (old || jsonb_build_object('lat', top.lat, 'lng', top.lng, 'checkedIn', top.n)) - 'elev' - 'elevFt';
    wps := jsonb_set(wps, array[idx::text], wp);
  end if;
  update routes set waypoints = wps where id = h.route_id;
  insert into route_base_pin_changes (route_id, action, climbers, total, lat, lng, moved_m, previous)
  values (h.route_id, case when d is null then 'placed' else 'moved' end, top.n, total, top.lat, top.lng,
          case when d is null then null else round(d::numeric, 1) end, old);
  update route_base_pin_changes set resolved_at = now(), resolved_by = uid, resolution = 'applied'
   where route_id = h.route_id and action = 'held' and resolved_at is null;
  return 'applied';
end;
$function$;

-- resolve_route_flag(p_id uuid, p_status text, p_note text) · may call: authenticated, service_role
CREATE OR REPLACE FUNCTION public.resolve_route_flag(p_id uuid, p_status text, p_note text DEFAULT NULL::text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  uid uuid := auth.uid();
  f   route_flags%rowtype;
  v_note text := nullif(btrim(coalesce(p_note, '')), '');
begin
  if not can_review(uid) then raise exception 'only ClimbMatch Safety can resolve a flag' using errcode = '42501'; end if;  -- 0530: a reviewer too
  if p_status not in ('fixed', 'dismissed') then raise exception 'unknown status: %', p_status; end if;
  select * into f from route_flags where id = p_id and status = 'open' for update;
  if not found then raise exception 'that flag is not open' using errcode = 'P0002'; end if;
  update route_flags set status = p_status, resolved_at = now(), resolved_by = uid, resolution_note = v_note where id = p_id;
  insert into moderation_actions (actor, action, target_kind, target_id, target_owner, note)
  values (uid, case p_status when 'fixed' then 'flag_fixed' else 'flag_dismissed' end, 'route_flag', p_id::text, f.reporter,
          f.route_id || '/' || coalesce(f.section, f.field, '*') || coalesce(': ' || v_note, ''));
  perform _notify(f.reporter, 'flag_resolved',
    case p_status when 'fixed' then 'Thanks — the route page was fixed' else 'Your flag was reviewed' end,
    'On ' || coalesce((select name from routes where id = f.route_id), 'a route') ||
    case when f.section is not null then ' (' || f.section || ')' when f.field is not null then ' (' || coalesce((select label from contribution_fields where form_key = f.field), f.field) || ')' else '' end ||
    case p_status when 'fixed' then ': fixed.' else ': no change was needed.' end || coalesce(' ' || v_note, ''),
    jsonb_build_object('route', f.route_id, 'field', f.field, 'flag', f.id));
end;
$function$;

-- resolve_wall_order(p_contribution_id uuid, p_status text, p_note text) · may call: authenticated, service_role
CREATE OR REPLACE FUNCTION public.resolve_wall_order(p_contribution_id uuid, p_status text, p_note text DEFAULT NULL::text)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  c contributions;
  n_listed integer := 0;
  who uuid;
  aname text;
  note text := nullif(btrim(coalesce(p_note, '')), '');
begin
  if not is_admin(auth.uid()) then
    raise exception 'only an admin can resolve a wall order suggestion';
  end if;
  if p_status not in ('approved', 'rejected') then
    raise exception 'a wall order suggestion resolves as approved (order written) or rejected (order kept), not %', p_status;
  end if;
  select * into c from contributions where id = p_contribution_id;
  if c.id is null then
    raise exception 'no contribution with id %', p_contribution_id;
  end if;
  if c.kind <> 'wall_order' then
    raise exception 'contribution % is not a wall order suggestion', p_contribution_id;
  end if;
  if c.status <> 'pending' then
    raise exception 'contribution % is already %', p_contribution_id, c.status;
  end if;

  if p_status = 'approved' then
    -- The listed climbs, in the order sent; a climb named twice keeps its first place.
    with listed as (
      select o.id, min(o.ord) as ord
        from jsonb_array_elements_text(c.value -> 'order') with ordinality as o(id, ord)
       group by o.id
    ), on_wall as (
      select r.id, l.ord, r.sort_order as was, r.name
        from routes r
        left join listed l on l.id = r.id
       where r.area_id = c.area_id
         and r.discipline is distinct from 'bouldering'
         and (l.id is not null or r.sort_order is not null)
    ), placed as (
      -- listed climbs first, in the list's order; then the placed climbs it does not name.
      select id, row_number() over (order by (ord is null), ord, was, name, id) as pos
        from on_wall
    )
    update routes r
       set sort_order = p.pos
      from placed p
     where r.id = p.id
       and r.sort_order is distinct from p.pos;

    select count(*) into n_listed
      from routes r
     where r.area_id = c.area_id
       and r.discipline is distinct from 'bouldering'
       and r.id in (select jsonb_array_elements_text(c.value -> 'order'));
    if n_listed < 2 then
      raise exception 'fewer than two of the climbs in this suggestion are still on the wall; nothing to order';
    end if;
  end if;

  update contributions
     set status = p_status, reviewed_by = auth.uid(), reviewed_at = now(), review_note = note
   where id = p_contribution_id;

  -- Tell the sender. contributor is text; an old anonymous row has no one to tell.
  who := _contributor_uuid(c.contributor);
  if who is not null and exists (select 1 from profiles where id = who) then
    select name into aname from areas where id = c.area_id;
    if p_status = 'approved' then
      perform _notify(who, 'contribution_approved',
        'Your wall order is live: ' || coalesce(aname, 'the wall you ordered'),
        'The climbs there are now listed in the order you sent.',
        jsonb_build_object('area', c.area_id));
    else
      perform _notify(who, 'contribution_rejected',
        'The wall order you sent wasn''t used: ' || coalesce(aname, 'that wall'),
        case when note is null then null else 'Reason: ' || note end,
        jsonb_build_object('area', c.area_id));
    end if;
  end if;
  return n_listed;
end $function$;

-- resolve_worklist_item(p_id uuid, p_status text, p_note text) · may call: authenticated, service_role
CREATE OR REPLACE FUNCTION public.resolve_worklist_item(p_id uuid, p_status text, p_note text DEFAULT NULL::text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare uid uuid := auth.uid();
begin
  if not is_admin(uid) then raise exception 'only an admin can close a worklist item' using errcode = '42501'; end if;
  if p_status not in ('open', 'done', 'ignored') then raise exception 'unknown status: %', p_status; end if;
  update review_worklist
     set status = p_status, note = left(nullif(btrim(coalesce(p_note, '')), ''), 1000),
         resolved_by = case when p_status = 'open' then null else uid end,
         resolved_at = case when p_status = 'open' then null else now() end
   where id = p_id;
  if not found then raise exception 'no worklist item with id %', p_id; end if;
end; $function$;

-- respond_to_log_tag(p_log_id uuid, p_verdict text) · may call: authenticated, service_role
CREATE OR REPLACE FUNCTION public.respond_to_log_tag(p_log_id uuid, p_verdict text)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare a uuid; tagged uuid[];
begin
  if auth.uid() is not null and p_verdict is distinct from 'denied' and not public.is_active_user(auth.uid()) then
    raise exception 'This account cannot post right now.' using errcode = '42501';
  end if;
  if auth.uid() is null then raise exception 'sign in to confirm a climb'; end if;
  if p_verdict not in ('confirmed', 'denied') then raise exception 'verdict must be confirmed or denied'; end if;
  select l.user_id, l.partners into a, tagged from climb_logs l where l.id = p_log_id;
  if a is null or not (auth.uid() = any(coalesce(tagged, '{}'))) or not log_tag_eligible(a) then
    raise exception 'you were not tagged on that climb' using errcode = '42501';
  end if;
  insert into climb_log_confirmations(log_id, partner_id, verdict)
       values (p_log_id, auth.uid(), p_verdict)
  on conflict (log_id, partner_id) do update set verdict = excluded.verdict, created_at = now();
  return p_verdict;
end $function$;

-- review_gps_submission(p_id uuid, p_action text, p_to_area boolean, p_notes text) · may call: authenticated, service_role
CREATE OR REPLACE FUNCTION public.review_gps_submission(p_id uuid, p_action text, p_to_area boolean DEFAULT false, p_notes text DEFAULT NULL::text)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  s gps_submissions%rowtype;
  v_area text;
  v_old jsonb;
  v_by text := nullif(left(coalesce((select email::text from auth.users where id = auth.uid()), ''), 254), '');
  v_notes text := nullif(left(btrim(coalesce(p_notes, '')), 2000), '');
  v_user uuid;
  v_route text;
  v_place text;
begin
  if not is_admin(auth.uid()) then
    raise exception 'admin only' using errcode = '42501';
  end if;
  if p_action not in ('approve', 'reject') then
    raise exception 'Unknown action.' using errcode = 'P0001';
  end if;
  select * into s from gps_submissions where id = p_id for update;
  if not found then
    raise exception 'That submission no longer exists.' using errcode = 'P0001';
  end if;
  if s.status is distinct from 'pending' then
    raise exception 'That submission was already reviewed.' using errcode = 'P0001';
  end if;

  -- WHO SENT IT (0469). validate-gps stores only the signed-in caller's own verified address, so the address
  -- names one account; a row with no match (an old or anonymous one) gets no alert, as before.
  select id into v_user from auth.users where s.climber_email is not null and lower(email::text) = lower(btrim(s.climber_email)) limit 1;
  select coalesce(nullif(name, ''), 'your climb') into v_route from routes where id = s.route_id;
  v_route := coalesce(v_route, 'your climb');

  if p_action = 'reject' then
    update gps_submissions set status = 'rejected', admin_notes = coalesce(v_notes, 'Rejected by admin'), updated_at = now() where id = p_id;
    perform _notify(v_user, 'contribution_rejected', 'Your GPS track for ' || v_route || ' was turned down',
                    case when v_notes is not null then 'Reason: ' || v_notes end, jsonb_build_object('route', s.route_id));
    return 'rejected';
  end if;

  if jsonb_typeof(s.gpx_data) <> 'array' or jsonb_array_length(s.gpx_data) < 10 then
    raise exception 'This line has fewer than 10 points, and the map draws nothing under 10. Reject it and ask for a fuller trace.' using errcode = 'P0001';
  end if;

  if p_to_area then
    select area_id into v_area from routes where id = s.route_id;
    if v_area is null then
      raise exception 'This climb is not filed under a crag, so there is nowhere to save the walk in.' using errcode = 'P0001';
    end if;
    select walkin_gpx into v_old from areas where id = v_area for update;
    update areas set walkin_gpx = s.gpx_data,
                     walkin_kind = case when s.device_type = 'Traced on the map' then 'traced' else 'recorded' end,
                     walkin_submission_id = s.id
     where id = v_area;
    update gps_submissions set status = 'approved', approved_at = now(), approved_by = v_by, admin_notes = v_notes,
                               area_id = v_area, replaced_gpx = v_old, updated_at = now()
     where id = p_id;
    select coalesce(nullif(name, ''), 'this crag') into v_place from areas where id = v_area;
    perform _notify(v_user, 'contribution_approved', 'Your GPS track is live: ' || v_route,
                    'It now draws the walk in for every climb at ' || coalesce(v_place, 'this crag') || '.', jsonb_build_object('route', s.route_id));
    return 'approved:area:' || v_area;
  end if;

  select gpx into v_old from routes where id = s.route_id for update;
  -- elev_pts was sampled along the OLD line, so it goes with it; the profile is rebuilt from a new one.
  update routes set gpx = s.gpx_data, elev_pts = null, gps_contributor_name = left(s.climber_name, 80) where id = s.route_id;
  update gps_submissions set status = 'approved', approved_at = now(), approved_by = v_by, admin_notes = v_notes,
                             replaced_gpx = v_old, updated_at = now()
   where id = p_id;
  perform _notify(v_user, 'contribution_approved', 'Your GPS track is live: ' || v_route,
                  'It now draws on the climb''s map.', jsonb_build_object('route', s.route_id));
  return 'approved:route:' || s.route_id;
end;
$function$;

-- revive_objective(p_route text) · may call: authenticated, service_role
CREATE OR REPLACE FUNCTION public.revive_objective(p_route text)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare v_n integer;
begin
  if auth.uid() is not null and not public.is_active_user(auth.uid()) then
    raise exception 'This account cannot post right now.' using errcode = '42501';
  end if;
  if auth.uid() is null then raise exception 'sign in to change your objectives'; end if;
  update objectives set revived_at = now() where user_id = auth.uid() and route_id = p_route;
  get diagnostics v_n = row_count;
  return v_n = 1;
end;
$function$;

-- route_base_checkin_points(p_route_id text) · may call: anon, authenticated, service_role
CREATE OR REPLACE FUNCTION public.route_base_checkin_points(p_route_id text)
 RETURNS TABLE(lat double precision, lng double precision, mine boolean)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select round(c.lat::numeric, 5)::double precision,
         round(c.lng::numeric, 5)::double precision,
         (c.user_id = auth.uid())
    from route_base_checkins c
   where c.route_id = p_route_id
   order by c.updated_at desc
   limit 200
$function$;

-- route_base_checkins_feedback() · may call: service_role
CREATE OR REPLACE FUNCTION public.route_base_checkins_feedback()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
begin
  perform apply_route_base_consensus(coalesce(new.route_id, old.route_id));
  return null;
end;
$function$;

-- route_base_spots(p_route_id text) · may call: anon, authenticated, service_role
CREATE OR REPLACE FUNCTION public.route_base_spots(p_route_id text)
 RETURNS TABLE(lat double precision, lng double precision, n integer, mine boolean, spread_m double precision, confirmed boolean)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  me     uuid := auth.uid();
  la     double precision[];
  lo     double precision[];
  mi     boolean[];
  ids    text[];
  alive  boolean[];
  total  integer;
  left_n integer;
  rnk    integer := 0;
  i      integer;
  j      integer;
  k      integer;
  s      double precision;
  best_i integer;
  best_k integer;
  best_s double precision;
  mem_la double precision[];
  mem_lo double precision[];
  c_lat  double precision;
  c_lng  double precision;
  sp     double precision;
  any_me boolean;
begin
  select array_agg(c.lat order by c.id), array_agg(c.lng order by c.id),
         array_agg(me is not null and c.user_id = me order by c.id), array_agg(c.id::text order by c.id)
    into la, lo, mi, ids
    from (select * from route_base_checkins where route_id = p_route_id order by updated_at desc limit 200) c;
  total := coalesce(array_length(la, 1), 0);
  if total = 0 then return; end if;
  alive := array_fill(true, array[total]);
  left_n := total;
  while left_n > 0 loop
    -- Seed: the remaining point with the most remaining neighbours within 25 m; ties go to the
    -- tighter neighbourhood, then the lower id, so the same rows always give the same answer.
    best_i := null;
    for i in 1..total loop
      continue when not alive[i];
      k := 0; s := 0;
      for j in 1..total loop
        continue when not alive[j];
        if base_checkin_dist_m(la[i], lo[i], la[j], lo[j]) <= 25 then k := k + 1; s := s + base_checkin_dist_m(la[i], lo[i], la[j], lo[j]); end if;
      end loop;
      if best_i is null or k > best_k or (k = best_k and (s < best_s or (s = best_s and ids[i] < ids[best_i]))) then
        best_i := i; best_k := k; best_s := s;
      end if;
    end loop;
    rnk := rnk + 1;
    mem_la := '{}'; mem_lo := '{}'; any_me := false;
    for j in 1..total loop
      continue when not alive[j];
      if base_checkin_dist_m(la[best_i], lo[best_i], la[j], lo[j]) <= 25 then
        mem_la := mem_la || la[j]; mem_lo := mem_lo || lo[j]; any_me := any_me or mi[j];
      end if;
    end loop;
    -- The centre is the MEDIAN of the members, so one stray reading cannot drag it.
    select percentile_cont(0.5) within group (order by x) into c_lat from unnest(mem_la) x;
    select percentile_cont(0.5) within group (order by x) into c_lng from unnest(mem_lo) x;
    sp := 0;
    for j in 1..total loop
      continue when not alive[j];
      if base_checkin_dist_m(la[best_i], lo[best_i], la[j], lo[j]) <= 25 then
        sp := greatest(sp, base_checkin_dist_m(c_lat, c_lng, la[j], lo[j]));
      end if;
    end loop;
    for j in 1..total loop
      if alive[j] and j <> best_i and base_checkin_dist_m(la[best_i], lo[best_i], la[j], lo[j]) <= 25 then alive[j] := false; left_n := left_n - 1; end if;
    end loop;
    alive[best_i] := false; left_n := left_n - 1;
    lat := round(c_lat::numeric, 5)::double precision;
    lng := round(c_lng::numeric, 5)::double precision;
    n := best_k;
    mine := any_me;
    spread_m := round(sp::numeric, 1)::double precision;
    confirmed := rnk = 1 and best_k >= 3 and best_k * 2 > total;
    return next;
  end loop;
end;
$function$;

-- route_base_wp_type(t text) · may call: anon, authenticated, public, service_role
CREATE OR REPLACE FUNCTION public.route_base_wp_type(t text)
 RETURNS boolean
 LANGUAGE sql
 IMMUTABLE
AS $function$
  select lower(btrim(coalesce(t, ''))) in ('base', 'route base', 'crag_base', 'crag base', 'route start',
    'route-start', 'route_start', 'start', 'climb', 'crag/route start', 'route')
$function$;

-- route_difficulty_votes(p_route text) · may call: anon, authenticated, service_role
CREATE OR REPLACE FUNCTION public.route_difficulty_votes(p_route text)
 RETURNS TABLE(axis text, rating smallint, n integer, mine boolean)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select r.axis, r.rating, count(*)::integer, (auth.uid() is not null and r.user_id = auth.uid()) as mine
    from route_difficulty_ratings r
   where r.route_id = p_route
   group by 1, 2, 4;
$function$;

-- route_field_confidence_map(p_route_id text) · may call: anon, authenticated, service_role
CREATE OR REPLACE FUNCTION public.route_field_confidence_map(p_route_id text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  r   routes%rowtype;
  res jsonb := '{}'::jsonb;
  f   record;
  reasons jsonb := '{}'::jsonb;
begin
  select * into r from routes where id = p_route_id;
  if not found then return null; end if;
  for f in select form_key from contribution_fields loop
    res := res || jsonb_build_object(f.form_key, _route_field_level_for(r, f.form_key));
  end loop;
  select coalesce(jsonb_object_agg(field, jsonb_build_object('reason', reason, 'set_at', set_at)), '{}'::jsonb)
    into reasons from route_field_confidence where route_id = p_route_id;
  return res || jsonb_build_object('_reasons', reasons);
end;
$function$;

-- route_field_is_empty(p_route_id text, p_field text) · may call: anon, authenticated, service_role
CREATE OR REPLACE FUNCTION public.route_field_is_empty(p_route_id text, p_field text)
 RETURNS boolean
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare col text; v jsonb;
begin
  if exists (select 1 from contributions c where c.route_id = p_route_id and c.kind = 'field'
              and c.field = p_field and c.status = 'approved') then return false; end if;
  select column_name into col from contribution_fields where form_key = p_field;
  if not found then return false; end if;           -- an unknown key is never "empty"
  if col is null then return true; end if;
  select to_jsonb(r) -> col into v from routes r where r.id = p_route_id;
  return v is null or v = 'null'::jsonb
    or (jsonb_typeof(v) = 'string' and btrim(v #>> '{}') = '')
    or (jsonb_typeof(v) = 'array'  and jsonb_array_length(v) = 0)
    or (jsonb_typeof(v) = 'object' and v = '{}'::jsonb);
end;
$function$;

-- route_field_level(p_route_id text, p_field text) · may call: anon, authenticated, service_role
CREATE OR REPLACE FUNCTION public.route_field_level(p_route_id text, p_field text)
 RETURNS text
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare r routes%rowtype;
begin
  select * into r from routes where id = p_route_id;
  if not found then return null; end if;
  return _route_field_level_for(r, p_field);
end;
$function$;

-- route_field_page_value(p_route_id text, p_field text) · may call: service_role
CREATE OR REPLACE FUNCTION public.route_field_page_value(p_route_id text, p_field text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare col text; v jsonb;
begin
  select coalesce(c.applied_value, c.value) into v
    from contributions c
   where c.route_id = p_route_id and c.kind = 'field' and c.field = p_field and c.status = 'approved'
   order by c.reviewed_at desc nulls last, c.created_at desc
   limit 1;
  if found then return v; end if;
  select column_name into col from contribution_fields where form_key = p_field;
  if col is null then return null; end if;
  select to_jsonb(r) -> col into v from routes r where r.id = p_route_id;
  return v;
end;
$function$;

-- route_gain_ft(gain_ft integer, itinerary jsonb) · may call: anon, authenticated, public, service_role
CREATE OR REPLACE FUNCTION public.route_gain_ft(gain_ft integer, itinerary jsonb)
 RETURNS numeric
 LANGUAGE sql
 IMMUTABLE PARALLEL SAFE
AS $function$
  select case
    when gain_ft > 0 then gain_ft::numeric
    when jsonb_typeof(itinerary -> 'days') = 'array' then nullif((
      select sum(case when jsonb_typeof(d -> 'gainFt') = 'number' then (d ->> 'gainFt')::numeric else 0 end)
      from jsonb_array_elements(itinerary -> 'days') d), 0)
  end
$function$;

-- route_grade_fits(disc text, gs text, gn numeric, rk numeric, ice numeric, mix numeric, aid numeric, snow numeric, commit text, o boolean[], lo numeric[], hi numeric[]) · may call: anon, authenticated, public, service_role
CREATE OR REPLACE FUNCTION public.route_grade_fits(disc text, gs text, gn numeric, rk numeric, ice numeric, mix numeric, aid numeric, snow numeric, commit text, o boolean[], lo numeric[], hi numeric[])
 RETURNS boolean
 LANGUAGE sql
 IMMUTABLE PARALLEL SAFE
AS $function$
  select coalesce(
    (
      (o[1] and (case when disc in ('sport', 'trad', 'toprope', 'rock') or gs = 'yds' then gn else rk end) is not null)
      or (o[2] and (case when gs = 'class' then gn end) is not null)
      or (o[3] and (case when gs = 'v' or (disc = 'bouldering' and gs is distinct from 'yds') then gn end) is not null)
      or (o[4] and coalesce(ice, case when gs = 'wi' then gn end) is not null)
      or (o[5] and coalesce(mix, case when gs = 'm' then gn end) is not null)
      or (o[6] and coalesce(aid, case when gs = 'aid' then gn end) is not null)
      or (o[7] and coalesce(snow, case when gs = 'snow' then gn end) is not null)
      or (o[8] and commitment_num(commit) is not null)
    )
    and grade_in(o[1], case when disc in ('sport', 'trad', 'toprope', 'rock') or gs = 'yds' then gn else rk end, lo[1], hi[1])
    and grade_in(o[2], case when gs = 'class' then gn end, lo[2], hi[2])
    and grade_in(o[3], case when gs = 'v' or (disc = 'bouldering' and gs is distinct from 'yds') then gn end, lo[3], hi[3])
    and grade_in(o[4], coalesce(ice, case when gs = 'wi' then gn end), lo[4], hi[4])
    and grade_in(o[5], coalesce(mix, case when gs = 'm' then gn end), lo[5], hi[5])
    and grade_in(o[6], coalesce(aid, case when gs = 'aid' then gn end), lo[6], hi[6])
    and grade_in(o[7], coalesce(snow, case when gs = 'snow' then gn end), lo[7], hi[7])
    and grade_in(o[8], commitment_num(commit), lo[8], hi[8]),
  false)
$function$;

-- route_grade_on(scale integer, disc text, gs text, gn numeric, rk numeric, ice numeric, mix numeric, aid numeric, snow numeric, commit text) · may call: anon, authenticated, public, service_role
CREATE OR REPLACE FUNCTION public.route_grade_on(scale integer, disc text, gs text, gn numeric, rk numeric, ice numeric, mix numeric, aid numeric, snow numeric, commit text)
 RETURNS numeric
 LANGUAGE sql
 IMMUTABLE PARALLEL SAFE
AS $function$
  select case scale
    when 1 then case when disc in ('sport', 'trad', 'toprope', 'rock') or gs = 'yds' then gn else rk end
    when 2 then case when gs = 'class' then gn end
    when 3 then case when gs = 'v' or (disc = 'bouldering' and gs is distinct from 'yds') then gn end
    when 4 then coalesce(ice, case when gs = 'wi' then gn end)
    when 5 then coalesce(mix, case when gs = 'm' then gn end)
    when 6 then coalesce(aid, case when gs = 'aid' then gn end)
    when 7 then coalesce(snow, case when gs = 'snow' then gn end)
    when 8 then commitment_num(commit)
    else gn end
$function$;

-- route_hazard_votes(p_route text) · may call: anon, authenticated, service_role
CREATE OR REPLACE FUNCTION public.route_hazard_votes(p_route text)
 RETURNS TABLE(hazard_label text, still integer, gone integer, mine text)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select v.hazard_label,
         (count(*) filter (where v.vote = 'still'))::integer,
         (count(*) filter (where v.vote = 'gone'))::integer,
         max(v.vote) filter (where v.user_id = auth.uid())
    from hazard_votes v
   where v.route_id = p_route
   group by v.hazard_label;
$function$;

-- route_is_of(disc text, more jsonb, discs text[]) · may call: anon, authenticated, public, service_role
CREATE OR REPLACE FUNCTION public.route_is_of(disc text, more jsonb, discs text[])
 RETURNS boolean
 LANGUAGE sql
 IMMUTABLE PARALLEL SAFE
AS $function$
  select disc = any (discs)
    or (more is not null and jsonb_typeof(more) = 'array'
      and more ?| (case when disc = 'bouldering' then array_remove(discs, 'alpine') else discs end))
$function$;

-- route_logged_with(p_route_id text, p_limit integer) · may call: anon, authenticated, public, service_role
CREATE OR REPLACE FUNCTION public.route_logged_with(p_route_id text, p_limit integer DEFAULT 5)
 RETURNS TABLE(route_id text, climbers integer)
 LANGUAGE sql
 STABLE
AS $function$
  select b.route_id, count(distinct a.user_id)::int as climbers
  from climb_logs a
  join climb_logs b
    on b.user_id = a.user_id
   and b.date_climbed = a.date_climbed
   and b.route_id <> a.route_id
  where a.route_id = p_route_id
    and a.date_climbed is not null
    and a.trip_report_visibility in ('public', 'crew', 'friends')
    and b.trip_report_visibility in ('public', 'crew', 'friends')
    and a.tick_type is distinct from 'Conditions'
    and b.tick_type is distinct from 'Conditions'
  group by b.route_id
  order by climbers desc, b.route_id
  limit greatest(1, least(p_limit, 20));
$function$;

-- route_name_is_placeholder(n text) · may call: anon, authenticated, public, service_role
CREATE OR REPLACE FUNCTION public.route_name_is_placeholder(n text)
 RETURNS boolean
 LANGUAGE sql
 IMMUTABLE PARALLEL SAFE
AS $function$
  SELECT n IS NULL
      OR btrim(n) = ''
      OR lower(btrim(n)) ~ '^(unknown|un-?named|project|route|no name|nameless|tbd|n/?a|\?+|(open|closed) project)$'
      -- "unnamed v0", "unnamed 5.10", "unnamed prow", "closed project 2", "5.12 face", "v2"
      OR lower(btrim(n)) ~ '^(un-?named|unknown|(open|closed) project)\s'
      OR lower(btrim(n)) ~ '^(v[0-9]+|5\.[0-9]+[a-d]?( face| slab| crack)?)$'
      -- import junk markers, not names anyone climbed
      OR lower(btrim(n)) ~ '^_?(delete|deleted|test|dummy|placeholder)$'
      -- "Lost In Space (var)" x3, distinguished only by grade: an unlabelled variation
      -- marker, so several real problems share one name by design
      OR lower(btrim(n)) ~ '\((var|var\.|variation)\)$'
$function$;

-- route_name_key(n text) · may call: anon, authenticated, public, service_role
CREATE OR REPLACE FUNCTION public.route_name_key(n text)
 RETURNS text
 LANGUAGE sql
 IMMUTABLE PARALLEL SAFE
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select coalesce(nullif(btrim(regexp_replace(' ' || public.search_canon(n) || ' ', '( the)+ ', ' ', 'g')), ''),
                  lower(btrim(n)))
      || '|' ||
         replace(replace(regexp_replace(coalesce(substring(btrim(n) from '[[:space:]''’′"+?!\[\]-]*$'), ''),
                                        '[[:space:]]', '', 'g'), '’', ''''), '′', '''')
$function$;

-- route_partner_listings_validate() · may call: service_role
CREATE OR REPLACE FUNCTION public.route_partner_listings_validate()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare d text; t text; n integer;
begin
  select rt.discipline, a.area_type into d, t from routes rt left join areas a on a.id = rt.area_id where rt.id = new.route_id;
  if not found then raise exception 'unknown route'; end if;
  if d in ('trad','sport','toprope','aid','bouldering') and coalesce(t, '') <> 'peak' then
    raise exception 'list yourself at the crag — partners for a crag climb are found by area';
  end if;
  select count(*) into n from route_partner_listings l where l.user_id = new.user_id and l.route_id <> new.route_id;
  if n >= 30 then raise exception 'at most 30 listed climbs'; end if;
  if new.note is not null and screening_match(new.note) is not null then
    raise exception 'that note can''t be posted — please reword it';
  end if;
  new.updated_at := now();
  return new;
end $function$;

-- route_private_conditions(p_route text) · may call: anon, authenticated, service_role
CREATE OR REPLACE FUNCTION public.route_private_conditions(p_route text)
 RETURNS TABLE(id uuid, reporter_key text, date_climbed date, tick_type text, discipline text, cond_tags text[], outcome_reasons text[], approach_minutes integer, climb_minutes integer, descent_minutes integer, car_to_car_minutes integer, snow_condition text, freezing_level_ft integer, water_level text, bug_pressure text, trail_condition text, protection_quality text, anchor_quality text, crowd_level text, temp_f integer, snow_depth text, seepage text, mud text, nights_out integer, camp_names text[], rappel_count integer, rappel_longest_m integer, rappel_rope text, summited boolean, sun_vote text)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select private.opaque_log_id(l.id),
         md5('reporter:' || (select salt from private.log_hash_salt) || ':' || l.user_id::text || ':' || l.route_id),
         l.date_climbed, l.tick_type, l.discipline,
         l.cond_tags, l.outcome_reasons,
         l.approach_minutes, l.climb_minutes, l.descent_minutes, l.car_to_car_minutes,
         l.snow_condition, l.freezing_level_ft, l.water_level, l.bug_pressure, l.trail_condition,
         l.protection_quality, l.anchor_quality, l.crowd_level,
         l.temp_f, l.snow_depth, l.seepage, l.mud,
         l.nights_out, l.camp_names,
         l.rappel_count, l.rappel_longest_m,
         case when l.rappel_rope in ('Single 30 m', 'Single 40 m', 'Single 50 m', 'Single 60 m', 'Single 70 m', 'Single 80 m', 'Double ropes') then l.rappel_rope end,
         l.summited,
         case when l.sun_vote in ('more', 'accurate', 'less') then l.sun_vote end
    from climb_logs l
   where l.route_id = p_route
     and l.trip_report_visibility is distinct from 'public'
     and l.moderation = 'visible'
     and (auth.uid() is null or l.user_id <> auth.uid())
     and not (l.trip_report_visibility = 'friends' and is_my_friend(l.user_id))
     and not (l.trip_report_visibility = 'crew' and l.crew_id in (
           select cm.crew_id from crew_members cm where cm.user_id = auth.uid() and cm.status = 'confirmed'))
     and not exists (select 1 from blocked_users b
                      where (b.blocker = l.user_id and b.blocked = auth.uid())
                         or (b.blocker = auth.uid() and b.blocked = l.user_id))
   order by l.date_climbed desc nulls last
   limit 60;
$function$;

-- route_ratings_refresh_stars() · may call: anon, authenticated, public, service_role
CREATE OR REPLACE FUNCTION public.route_ratings_refresh_stars()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
begin
  if tg_op in ('UPDATE', 'DELETE') then perform refresh_route_stars(old.route_id); end if;
  if tg_op in ('INSERT', 'UPDATE') and (tg_op = 'INSERT' or new.route_id is distinct from old.route_id or new.stars is distinct from old.stars) then
    perform refresh_route_stars(new.route_id);
  end if;
  return null;
end;
$function$;

-- route_slug(txt text) · may call: anon, authenticated, public, service_role
CREATE OR REPLACE FUNCTION public.route_slug(txt text)
 RETURNS text
 LANGUAGE sql
 IMMUTABLE
AS $function$
  select trim(both '_' from regexp_replace(lower(coalesce(txt,'')), '[^a-z0-9]+', '_', 'g'));
$function$;

-- route_star_summary(p_route_id text) · may call: anon, authenticated, service_role
CREATE OR REPLACE FUNCTION public.route_star_summary(p_route_id text)
 RETURNS TABLE(stars numeric, raters integer)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  with header as (
    select rr.user_id, rr.stars::numeric as stars from route_ratings rr where rr.route_id = p_route_id
  ), logged as (
    select distinct on (cl.user_id) cl.user_id, cl.stars::numeric as stars
    from climb_logs cl
    where cl.route_id = p_route_id and cl.stars between 1 and 5
      and cl.trip_report_visibility = 'public' and cl.moderation = 'visible'
      and not exists (select 1 from header h where h.user_id = cl.user_id)
    order by cl.user_id, cl.date_climbed desc nulls last, cl.created_at desc
  ), votes as (
    select stars from header union all select stars from logged
  )
  select round(avg(stars), 2), count(*)::integer from votes;
$function$;

-- route_stats(p_route text) · may call: anon, authenticated, service_role
CREATE OR REPLACE FUNCTION public.route_stats(p_route text)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  with logs as (
    select l.user_id, l.date_climbed, l.tick_type, l.summited, l.outcome_reasons,
           l.car_to_car_minutes, l.party_size, l.grade_feel, l.grade_vote, l.created_at,
           (l.trip_report_visibility = 'public') as public,
           (l.tick_type is distinct from 'Conditions') as climb,
           (coalesce(l.tick_type, '') not in ('Attempt', 'Turned around', 'Fell', 'Hung', 'Project', 'Conditions')) as sent
      from climb_logs l
     where l.route_id = p_route and l.moderation = 'visible'
  ), header as (
    select rr.user_id, rr.stars from route_ratings rr where rr.route_id = p_route
  ), logged as (
    select distinct on (cl.user_id) cl.user_id, cl.stars::smallint as stars
      from climb_logs cl
     where cl.route_id = p_route and cl.stars between 1 and 5
       and cl.trip_report_visibility = 'public' and cl.moderation = 'visible'
       and not exists (select 1 from header h where h.user_id = cl.user_id)
     order by cl.user_id, cl.date_climbed desc nulls last, cl.created_at desc
  ), votes as (
    select stars from header union all select stars from logged
  ), views as (
    select count(*) as total,
           count(*) filter (where day > (now() at time zone 'utc')::date - 30) as last30,
           min(day) as since
      from route_views where route_id = p_route
  ), grade_votes as (
    -- ONE vote a climber: their latest log of this climb that names a grade.
    select distinct on (user_id) grade_vote as g
      from logs
     where climb and grade_vote is not null
     order by user_id, date_climbed desc nulls last, created_at desc
  ), c2c as (
    select car_to_car_minutes as m from logs
     where climb and car_to_car_minutes between 10 and 20160
  ), party as (
    select party_size as p from logs where climb and party_size between 1 and 30
  )
  select jsonb_build_object(
    'views_total',     (select total from views),
    'views_30d',       (select last30 from views),
    'views_since',     (select since from views),
    'climbs',          (select count(*) from logs where climb),
    'climbers',        (select count(distinct user_id) from logs where climb),
    'sends',           (select count(*) from logs where sent),
    'senders',         (select count(distinct user_id) from logs where sent),
    'climbers_12m',    (select count(distinct user_id) from logs where climb and date_climbed > current_date - 365),
    'senders_12m',     (select count(distinct user_id) from logs where sent and date_climbed > current_date - 365),
    'last_climbed',    (select max(date_climbed) from logs where climb and public),
    'objectives',      (select count(distinct o.user_id) from objectives o where o.route_id = p_route and private.objective_live(o.user_id, o.route_id, coalesce(o.revived_at, o.created_at))),
    'star_counts',     (select jsonb_build_array(
                          count(*) filter (where stars = 1), count(*) filter (where stars = 2),
                          count(*) filter (where stars = 3), count(*) filter (where stars = 4),
                          count(*) filter (where stars = 5)) from votes),
    'sends_by_month',  (select jsonb_agg(coalesce(c.n, 0) order by m.m)
                          from generate_series(1, 12) as m(m)
                          left join (select extract(month from date_climbed)::int as m, count(*) as n
                                       from logs where sent and date_climbed is not null group by 1) c
                            on c.m = m.m),
    'tick_counts',     (select coalesce(jsonb_object_agg(t, n), '{}'::jsonb)
                          from (select tick_type as t, count(*) as n from logs
                                 where climb and tick_type is not null and tick_type <> ''
                                 group by 1) x),
    'summit_answers',  (select count(*) from logs where climb and summited is not null),
    'summits',         (select count(*) from logs where climb and summited),
    'turnback_reasons',(select coalesce(jsonb_object_agg(r, n), '{}'::jsonb)
                          from (select r, count(*) as n from logs, unnest(outcome_reasons) as r
                                 where climb and r is not null and r <> '' group by 1) x),
    'c2c_n',           (select count(*) from c2c),
    'c2c_median_min',  (select case when count(*) >= 3
                                    then round(percentile_cont(0.5) within group (order by m))::int end from c2c),
    'party_n',         (select count(*) from party),
    'grade_feel',      (select jsonb_build_object(
                          'soft',  count(*) filter (where grade_feel = 'soft'),
                          'right', count(*) filter (where grade_feel = 'right'),
                          'stiff', count(*) filter (where grade_feel = 'stiff'))
                          from logs where climb),
    'grade_votes',     (select coalesce(jsonb_object_agg(g, n), '{}'::jsonb)
                          from (select g, count(*) as n from grade_votes group by 1) x),
    'party_median',    (select case when count(*) >= 3
                                    then percentile_cont(0.5) within group (order by p) end from party)
  );
$function$;

-- route_trip_km(dist_km numeric, outing_shape text, itinerary jsonb) · may call: anon, authenticated, public, service_role
CREATE OR REPLACE FUNCTION public.route_trip_km(dist_km numeric, outing_shape text, itinerary jsonb)
 RETURNS numeric
 LANGUAGE sql
 IMMUTABLE PARALLEL SAFE
AS $function$
  select coalesce(
    case when jsonb_typeof(itinerary -> 'days') = 'array' and jsonb_array_length(itinerary -> 'days') > 0 then (
      select case when count(*) filter (where jsonb_typeof(d -> 'miles') = 'number') * 2 >= count(*)
        then nullif(sum(case when jsonb_typeof(d -> 'miles') = 'number' then (d ->> 'miles')::numeric else 0 end), 0) * 1.60934 end
      from jsonb_array_elements(itinerary -> 'days') d) end,
    case when dist_km > 0 then case when outing_shape in ('loop', 'point') then dist_km else dist_km * 2 end end)
$function$;

-- routes_bump_area_disciplines() · may call: anon, authenticated, public, service_role
CREATE OR REPLACE FUNCTION public.routes_bump_area_disciplines()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
declare
  aid text;
begin
  if tg_op in ('INSERT','UPDATE') then
    for aid in select id from areas where area_type in ('peak','crag')
                 and path @> (select path from areas where id = new.area_id) loop
      perform areas_recompute_disciplines(aid);
    end loop;
  end if;
  if tg_op = 'DELETE' or (tg_op = 'UPDATE' and old.area_id is distinct from new.area_id) then
    for aid in select id from areas where area_type in ('peak','crag')
                 and path @> (select path from areas where id = old.area_id) loop
      perform areas_recompute_disciplines(aid);
    end loop;
  end if;
  return null;
end $function$;

-- routes_bump_area_rollup() · may call: anon, authenticated, public, service_role
CREATE OR REPLACE FUNCTION public.routes_bump_area_rollup()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
begin
  if tg_op = 'UPDATE'
     and old.area_id is not distinct from new.area_id
     and old.discipline is not distinct from new.discipline
     and old.grade_system is not distinct from new.grade_system
     and area_rollup_bucket(old.grade_system, old.grade_num) = area_rollup_bucket(new.grade_system, new.grade_num) then
    return null;  -- a grade edit inside the same bucket (5.10a -> 5.10b) changes no count
  end if;
  if tg_op in ('DELETE', 'UPDATE') and old.area_id is not null then
    update area_route_rollup set n = n - 1
     where area_id = old.area_id and disc = coalesce(old.discipline, '') and sys = coalesce(old.grade_system, '')
       and b = area_rollup_bucket(old.grade_system, old.grade_num);
    delete from area_route_rollup
     where area_id = old.area_id and disc = coalesce(old.discipline, '') and sys = coalesce(old.grade_system, '')
       and b = area_rollup_bucket(old.grade_system, old.grade_num) and n <= 0;
  end if;
  if tg_op in ('INSERT', 'UPDATE') and new.area_id is not null then
    insert into area_route_rollup (area_id, disc, sys, b, n)
    values (new.area_id, coalesce(new.discipline, ''), coalesce(new.grade_system, ''), area_rollup_bucket(new.grade_system, new.grade_num), 1)
    on conflict (area_id, disc, sys, b) do update set n = area_route_rollup.n + 1;
  end if;
  return null;
end $function$;

-- routes_bump_counts() · may call: anon, authenticated, public, service_role
CREATE OR REPLACE FUNCTION public.routes_bump_counts()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
  begin
    if tg_op in ('INSERT','UPDATE') then
      update areas set route_count = route_count + 1
        where path @> (select path from areas where id = new.area_id);
    end if;
    if tg_op in ('DELETE','UPDATE') then
      update areas set route_count = route_count - 1
        where path @> (select path from areas where id = old.area_id);
    end if;
    return null;
  end $function$;

-- routes_bump_dominant_discipline() · may call: anon, authenticated, public, service_role
CREATE OR REPLACE FUNCTION public.routes_bump_dominant_discipline()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
begin
  if tg_op in ('INSERT','UPDATE') then
    perform areas_update_dominant_discipline(new.area_id);
  end if;
  if tg_op = 'DELETE' or (tg_op = 'UPDATE' and old.area_id is distinct from new.area_id) then
    perform areas_update_dominant_discipline(old.area_id);
  end if;
  return null;
end $function$;

-- routes_fill_grade_numbers() · may call: anon, authenticated, public, service_role
CREATE OR REPLACE FUNCTION public.routes_fill_grade_numbers()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_temp'
AS $function$
begin
  new.rock_grade_num := case
    when new.discipline in ('alpine', 'mountaineering', 'scrambling', 'ice', 'mixed', 'aid')
     and new.grade_system is distinct from 'yds'
    then yds_max_num(case when new.grade ~ '5\.\d' then new.grade when new.rock_grade ~ '5\.\d' then new.rock_grade end)
  end;
  -- A Class row's number follows its label: filled when empty, and re-read when the grade (or the system) changes
  -- while the write left grade_num as it was. A write that sets grade_num itself (picker_grade_num on approval, the
  -- correction applier) is kept.
  if new.grade_system = 'class' and (new.grade_num is null or (tg_op = 'UPDATE'
      and (new.grade is distinct from old.grade or new.grade_system is distinct from old.grade_system)
      and new.grade_num is not distinct from old.grade_num)) then
    new.grade_num := class_grade_num(new.grade);
  end if;
  return new;
end
$function$;

-- routes_fill_snow_grade_num() · may call: anon, authenticated, public, service_role
CREATE OR REPLACE FUNCTION public.routes_fill_snow_grade_num()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_temp'
AS $function$
begin
  new.snow_grade_num := coalesce(snow_grade_step(new.grade), new.snow_grade_num);
  return new;
end
$function$;

-- routes_in_subtree(root_id text, q text, disc text, min_grade numeric, max_grade numeric, min_stars numeric, min_pitches integer, min_length_m integer, max_length_m integer, sort_by text, lim integer, off integer, grade_sys text, min_gain_ft integer, max_gain_ft integer, min_trip_km numeric, max_trip_km numeric, min_elev_ft integer, min_prom_ft integer, near_lat double precision, near_lng double precision, within_km numeric, grade_ranges jsonb, max_pitches integer, max_elev_ft integer) · may call: anon, authenticated, public, service_role
CREATE OR REPLACE FUNCTION public.routes_in_subtree(root_id text, q text DEFAULT NULL::text, disc text DEFAULT NULL::text, min_grade numeric DEFAULT NULL::numeric, max_grade numeric DEFAULT NULL::numeric, min_stars numeric DEFAULT NULL::numeric, min_pitches integer DEFAULT NULL::integer, min_length_m integer DEFAULT NULL::integer, max_length_m integer DEFAULT NULL::integer, sort_by text DEFAULT 'name'::text, lim integer DEFAULT 50, off integer DEFAULT 0, grade_sys text DEFAULT NULL::text, min_gain_ft integer DEFAULT NULL::integer, max_gain_ft integer DEFAULT NULL::integer, min_trip_km numeric DEFAULT NULL::numeric, max_trip_km numeric DEFAULT NULL::numeric, min_elev_ft integer DEFAULT NULL::integer, min_prom_ft integer DEFAULT NULL::integer, near_lat double precision DEFAULT NULL::double precision, near_lng double precision DEFAULT NULL::double precision, within_km numeric DEFAULT NULL::numeric, grade_ranges jsonb DEFAULT NULL::jsonb, max_pitches integer DEFAULT NULL::integer, max_elev_ft integer DEFAULT NULL::integer)
 RETURNS SETOF routes
 LANGUAGE plpgsql
 STABLE
 SET plan_cache_mode TO 'force_custom_plan'
AS $function$
declare
  -- 0550: one range per grading scale, decoded ONCE (see route_grade_fits).
  g_on boolean[] := grade_ranges_on(grade_ranges);
  g_lo numeric[] := grade_ranges_bound(grade_ranges, 0);
  g_hi numeric[] := grade_ranges_bound(grade_ranges, 1);
  -- Split ONCE into a variable: inline, string_to_array() made the planner re-evaluate it per row
  -- (a crag took 9 s instead of 0.34 s, measured 2026-10-21).
  discs text[] := string_to_array(nullif(disc, ''), ',');
  -- A radius needs both a point and a distance; a point alone still sorts by distance.
  has_pt boolean := near_lat is not null and near_lng is not null;
  has_r boolean := near_lat is not null and near_lng is not null and within_km is not null;
  dlat double precision := coalesce(within_km, 0) / 111.0;
  dlng double precision := coalesce(within_km, 0) / greatest(1.0, 111.0 * cos(radians(coalesce(near_lat, 0))));
  -- 0674: the ONE scale being searched (route_grade_on's numbering), or null for none or several.
  sort_scale int := coalesce(array_position(array['', '', '', 'wi', 'm', 'aid', 'snow'], nullif(grade_sys, '')),
    case when cardinality(array_positions(g_on, true)) = 1 then array_position(g_on, true) end);
begin
  if q is null or btrim(q) = '' then
    return query
  with ra as materialized (
    select a.id, a.name, case when has_pt and a.lat is not null then km_between(near_lat, near_lng, a.lat, a.lng) end as km
    from areas a
    join areas root on root.id = root_id
    where a.path <@ root.path
      and (min_elev_ft is null or a.elevation_ft >= min_elev_ft)
      and (max_elev_ft is null or a.elevation_ft <= max_elev_ft)
      and (min_prom_ft is null or a.prominence_ft >= min_prom_ft)
      -- the box first (cheap), then the circle
      and (not has_r or (a.lat between near_lat - dlat and near_lat + dlat and a.lng between near_lng - dlng and near_lng + dlng
        and km_between(near_lat, near_lng, a.lat, a.lng) <= within_km))
  )
  select r.* from ra cross join lateral (
    select x.* from routes x
    where x.area_id = ra.id
    and (discs is null or route_is_of(x.discipline, x.disciplines, discs))
    and (case
      when grade_sys = 'wi' then x.ice_grade_num is not null and (min_grade is null or x.ice_grade_num >= min_grade) and (max_grade is null or x.ice_grade_num <= max_grade)
      when grade_sys = 'm' then x.mixed_grade_num is not null and (min_grade is null or x.mixed_grade_num >= min_grade) and (max_grade is null or x.mixed_grade_num <= max_grade)
      when grade_sys = 'aid' then x.aid_grade_num is not null and (min_grade is null or x.aid_grade_num >= min_grade) and (max_grade is null or x.aid_grade_num <= max_grade)
      when grade_sys = 'snow' then x.snow_grade_num is not null and (min_grade is null or x.snow_grade_num >= min_grade) and (max_grade is null or x.snow_grade_num <= max_grade)
      else (grade_sys is null or grade_sys = '' or x.grade_system = grade_sys)
        and (min_grade is null or x.grade_num + 0 >= min_grade)
        and (max_grade is null or x.grade_num + 0 <= max_grade)
    end)
    and (min_stars is null or coalesce(x.stars, 0) = 0 or x.stars >= min_stars)
    and (min_pitches is null or coalesce(nullif(x.pitches, 0),
         case when x.discipline = 'bouldering' then 0 else 1 end) >= min_pitches)
    and (max_pitches is null or coalesce(nullif(x.pitches, 0),
         case when x.discipline = 'bouldering' then 0 else 1 end) <= max_pitches)
    and (min_length_m is null or x.length_m >= min_length_m)
    and (max_length_m is null or x.length_m <= max_length_m)
    and (min_gain_ft is null or route_gain_ft(x.gain_ft, x.itinerary) >= min_gain_ft)
    and (max_gain_ft is null or route_gain_ft(x.gain_ft, x.itinerary) <= max_gain_ft)
    and (min_trip_km is null or route_trip_km(x.dist_km, x.outing_shape, x.itinerary) >= min_trip_km)
    and (max_trip_km is null or route_trip_km(x.dist_km, x.outing_shape, x.itinerary) <= max_trip_km)
    and (g_on is null or route_grade_fits(x.discipline, x.grade_system, x.grade_num, x.rock_grade_num, x.ice_grade_num, x.mixed_grade_num, x.aid_grade_num, x.snow_grade_num, x.commitment, g_on, g_lo, g_hi))
    offset 0
  ) r
  order by
    case when sort_by = 'near' then ra.km end asc nulls last,
    case when sort_by in ('area', 'lr', 'rl', 'near') then ra.name end asc nulls last,
    case when sort_by in ('area', 'lr', 'rl', 'near') then ra.id end asc,
    case when sort_by in ('lr', 'near') then r.sort_order end asc nulls last,
    case when sort_by = 'rl' then r.sort_order end desc nulls last,
    case when sort_by = 'grade_asc' then route_grade_on(sort_scale, r.discipline, r.grade_system, r.grade_num, r.rock_grade_num, r.ice_grade_num, r.mixed_grade_num, r.aid_grade_num, r.snow_grade_num, r.commitment) end asc nulls last,
    case when sort_by = 'grade_desc' then route_grade_on(sort_scale, r.discipline, r.grade_system, r.grade_num, r.rock_grade_num, r.ice_grade_num, r.mixed_grade_num, r.aid_grade_num, r.snow_grade_num, r.commitment) end desc nulls last,
    case when sort_by = 'stars_desc' then r.stars end desc nulls last,
    case when sort_by = 'name_desc' then r.name end desc,
    case when sort_by = 'classic' then r.classic end desc nulls last,
    case when sort_by = 'classic' then r.classic_score end desc nulls last,
    case when sort_by = 'classic' then r.stars end desc nulls last,
    case when sort_by = 'len_desc' then r.length_m end desc nulls last,
    case when sort_by = 'len_asc' then r.length_m end asc nulls last,
    case when sort_by = 'pitches_desc' then nullif(r.pitches, 0) end desc nulls last,
    case when sort_by = 'gain_desc' then route_gain_ft(r.gain_ft, r.itinerary) end desc nulls last,
    case when sort_by = 'gain_asc' then route_gain_ft(r.gain_ft, r.itinerary) end asc nulls last,
    r.name asc
  limit lim offset off;
    return;
  end if;

  return query

  select r.* from routes r
  join areas ra on ra.id = r.area_id
  join areas root on root.id = root_id
  where ra.path <@ root.path
    and (q is null or q = '' or coalesce(r.name_search, search_norm(r.name)) like all (search_patterns(q)))
    and (search_lead_pattern(q) is null or r.name_search like search_lead_pattern(q))
    and (discs is null or route_is_of(r.discipline, r.disciplines, discs))
    and (case
      when grade_sys = 'wi' then r.ice_grade_num is not null and (min_grade is null or r.ice_grade_num >= min_grade) and (max_grade is null or r.ice_grade_num <= max_grade)
      when grade_sys = 'm' then r.mixed_grade_num is not null and (min_grade is null or r.mixed_grade_num >= min_grade) and (max_grade is null or r.mixed_grade_num <= max_grade)
      when grade_sys = 'aid' then r.aid_grade_num is not null and (min_grade is null or r.aid_grade_num >= min_grade) and (max_grade is null or r.aid_grade_num <= max_grade)
      when grade_sys = 'snow' then r.snow_grade_num is not null and (min_grade is null or r.snow_grade_num >= min_grade) and (max_grade is null or r.snow_grade_num <= max_grade)
      else (grade_sys is null or grade_sys = '' or r.grade_system = grade_sys)
        and (min_grade is null or r.grade_num + 0 >= min_grade)
        and (max_grade is null or r.grade_num + 0 <= max_grade)
    end)
    and (min_stars is null or coalesce(r.stars, 0) = 0 or r.stars >= min_stars)
    and (min_pitches is null or coalesce(nullif(r.pitches, 0),
         case when r.discipline = 'bouldering' then 0 else 1 end) >= min_pitches)
    and (max_pitches is null or coalesce(nullif(r.pitches, 0),
         case when r.discipline = 'bouldering' then 0 else 1 end) <= max_pitches)
    and (min_length_m is null or r.length_m >= min_length_m)
    and (max_length_m is null or r.length_m <= max_length_m)
    and (min_gain_ft is null or route_gain_ft(r.gain_ft, r.itinerary) >= min_gain_ft)
    and (max_gain_ft is null or route_gain_ft(r.gain_ft, r.itinerary) <= max_gain_ft)
    and (min_trip_km is null or route_trip_km(r.dist_km, r.outing_shape, r.itinerary) >= min_trip_km)
    and (max_trip_km is null or route_trip_km(r.dist_km, r.outing_shape, r.itinerary) <= max_trip_km)
    and (g_on is null or route_grade_fits(r.discipline, r.grade_system, r.grade_num, r.rock_grade_num, r.ice_grade_num, r.mixed_grade_num, r.aid_grade_num, r.snow_grade_num, r.commitment, g_on, g_lo, g_hi))
    and (min_elev_ft is null or ra.elevation_ft >= min_elev_ft)
    and (max_elev_ft is null or ra.elevation_ft <= max_elev_ft)
    and (min_prom_ft is null or ra.prominence_ft >= min_prom_ft)
    and (not has_r or km_between(near_lat, near_lng, ra.lat, ra.lng) <= within_km)
  order by
    case when sort_by = 'near' and has_pt then km_between(near_lat, near_lng, ra.lat, ra.lng) end asc nulls last,
    case when sort_by in ('area', 'lr', 'rl', 'near') then ra.name end asc nulls last,
    case when sort_by in ('area', 'lr', 'rl', 'near') then ra.id end asc,
    case when sort_by in ('lr', 'near') then r.sort_order end asc nulls last,
    case when sort_by = 'rl' then r.sort_order end desc nulls last,
    case when sort_by = 'grade_asc' then route_grade_on(sort_scale, r.discipline, r.grade_system, r.grade_num, r.rock_grade_num, r.ice_grade_num, r.mixed_grade_num, r.aid_grade_num, r.snow_grade_num, r.commitment) end asc nulls last,
    case when sort_by = 'grade_desc' then route_grade_on(sort_scale, r.discipline, r.grade_system, r.grade_num, r.rock_grade_num, r.ice_grade_num, r.mixed_grade_num, r.aid_grade_num, r.snow_grade_num, r.commitment) end desc nulls last,
    case when sort_by = 'stars_desc' then r.stars end desc nulls last,
    case when sort_by = 'name_desc' then r.name end desc,
    case when sort_by = 'classic' then r.classic end desc nulls last,
    case when sort_by = 'classic' then r.classic_score end desc nulls last,
    case when sort_by = 'classic' then r.stars end desc nulls last,
    case when sort_by = 'len_desc' then r.length_m end desc nulls last,
    case when sort_by = 'len_asc' then r.length_m end asc nulls last,
    case when sort_by = 'pitches_desc' then nullif(r.pitches, 0) end desc nulls last,
    case when sort_by = 'gain_desc' then route_gain_ft(r.gain_ft, r.itinerary) end desc nulls last,
    case when sort_by = 'gain_asc' then route_gain_ft(r.gain_ft, r.itinerary) end asc nulls last,
    r.name asc
  limit lim offset off;
end
$function$;

-- routes_in_subtree_count(root_id text, q text, disc text, min_grade numeric, max_grade numeric, min_stars numeric, min_pitches integer, min_length_m integer, max_length_m integer, grade_sys text, min_gain_ft integer, max_gain_ft integer, min_trip_km numeric, max_trip_km numeric, min_elev_ft integer, min_prom_ft integer, near_lat double precision, near_lng double precision, within_km numeric, grade_ranges jsonb, max_pitches integer, max_elev_ft integer) · may call: anon, authenticated, public, service_role
CREATE OR REPLACE FUNCTION public.routes_in_subtree_count(root_id text, q text DEFAULT NULL::text, disc text DEFAULT NULL::text, min_grade numeric DEFAULT NULL::numeric, max_grade numeric DEFAULT NULL::numeric, min_stars numeric DEFAULT NULL::numeric, min_pitches integer DEFAULT NULL::integer, min_length_m integer DEFAULT NULL::integer, max_length_m integer DEFAULT NULL::integer, grade_sys text DEFAULT NULL::text, min_gain_ft integer DEFAULT NULL::integer, max_gain_ft integer DEFAULT NULL::integer, min_trip_km numeric DEFAULT NULL::numeric, max_trip_km numeric DEFAULT NULL::numeric, min_elev_ft integer DEFAULT NULL::integer, min_prom_ft integer DEFAULT NULL::integer, near_lat double precision DEFAULT NULL::double precision, near_lng double precision DEFAULT NULL::double precision, within_km numeric DEFAULT NULL::numeric, grade_ranges jsonb DEFAULT NULL::jsonb, max_pitches integer DEFAULT NULL::integer, max_elev_ft integer DEFAULT NULL::integer)
 RETURNS bigint
 LANGUAGE plpgsql
 STABLE
 SET plan_cache_mode TO 'force_custom_plan'
AS $function$
declare
  -- 0550: one range per grading scale, decoded ONCE (see route_grade_fits).
  g_on boolean[] := grade_ranges_on(grade_ranges);
  g_lo numeric[] := grade_ranges_bound(grade_ranges, 0);
  g_hi numeric[] := grade_ranges_bound(grade_ranges, 1);
  discs text[] := string_to_array(nullif(disc, ''), ',');
  has_r boolean := near_lat is not null and near_lng is not null and within_km is not null;
  dlat double precision := coalesce(within_km, 0) / 111.0;
  dlng double precision := coalesce(within_km, 0) / greatest(1.0, 111.0 * cos(radians(coalesce(near_lat, 0))));
begin
  if q is null or btrim(q) = '' then
    return (
  with ra as materialized (
    select a.id from areas a
    join areas root on root.id = root_id
    where a.path <@ root.path
      and (min_elev_ft is null or a.elevation_ft >= min_elev_ft)
      and (max_elev_ft is null or a.elevation_ft <= max_elev_ft)
      and (min_prom_ft is null or a.prominence_ft >= min_prom_ft)
      and (not has_r or (a.lat between near_lat - dlat and near_lat + dlat and a.lng between near_lng - dlng and near_lng + dlng
        and km_between(near_lat, near_lng, a.lat, a.lng) <= within_km))
  )
  select count(*) from ra cross join lateral (
    select 1 from routes x
    where x.area_id = ra.id
    and (discs is null or route_is_of(x.discipline, x.disciplines, discs))
    and (case
      when grade_sys = 'wi' then x.ice_grade_num is not null and (min_grade is null or x.ice_grade_num >= min_grade) and (max_grade is null or x.ice_grade_num <= max_grade)
      when grade_sys = 'm' then x.mixed_grade_num is not null and (min_grade is null or x.mixed_grade_num >= min_grade) and (max_grade is null or x.mixed_grade_num <= max_grade)
      when grade_sys = 'aid' then x.aid_grade_num is not null and (min_grade is null or x.aid_grade_num >= min_grade) and (max_grade is null or x.aid_grade_num <= max_grade)
      when grade_sys = 'snow' then x.snow_grade_num is not null and (min_grade is null or x.snow_grade_num >= min_grade) and (max_grade is null or x.snow_grade_num <= max_grade)
      else (grade_sys is null or grade_sys = '' or x.grade_system = grade_sys)
        and (min_grade is null or x.grade_num + 0 >= min_grade)
        and (max_grade is null or x.grade_num + 0 <= max_grade)
    end)
    and (min_stars is null or coalesce(x.stars, 0) = 0 or x.stars >= min_stars)
    and (min_pitches is null or coalesce(nullif(x.pitches, 0),
         case when x.discipline = 'bouldering' then 0 else 1 end) >= min_pitches)
    and (max_pitches is null or coalesce(nullif(x.pitches, 0),
         case when x.discipline = 'bouldering' then 0 else 1 end) <= max_pitches)
    and (min_length_m is null or x.length_m >= min_length_m)
    and (max_length_m is null or x.length_m <= max_length_m)
    and (min_gain_ft is null or route_gain_ft(x.gain_ft, x.itinerary) >= min_gain_ft)
    and (max_gain_ft is null or route_gain_ft(x.gain_ft, x.itinerary) <= max_gain_ft)
    and (min_trip_km is null or route_trip_km(x.dist_km, x.outing_shape, x.itinerary) >= min_trip_km)
    and (max_trip_km is null or route_trip_km(x.dist_km, x.outing_shape, x.itinerary) <= max_trip_km)
    and (g_on is null or route_grade_fits(x.discipline, x.grade_system, x.grade_num, x.rock_grade_num, x.ice_grade_num, x.mixed_grade_num, x.aid_grade_num, x.snow_grade_num, x.commitment, g_on, g_lo, g_hi))
    offset 0
  ) r
    );
  end if;

  return (

  select count(*) from routes r
  join areas ra on ra.id = r.area_id
  join areas root on root.id = root_id
  where ra.path <@ root.path
    and (q is null or q = '' or coalesce(r.name_search, search_norm(r.name)) like all (search_patterns(q)))
    and (search_lead_pattern(q) is null or r.name_search like search_lead_pattern(q))
    and (discs is null or route_is_of(r.discipline, r.disciplines, discs))
    and (case
      when grade_sys = 'wi' then r.ice_grade_num is not null and (min_grade is null or r.ice_grade_num >= min_grade) and (max_grade is null or r.ice_grade_num <= max_grade)
      when grade_sys = 'm' then r.mixed_grade_num is not null and (min_grade is null or r.mixed_grade_num >= min_grade) and (max_grade is null or r.mixed_grade_num <= max_grade)
      when grade_sys = 'aid' then r.aid_grade_num is not null and (min_grade is null or r.aid_grade_num >= min_grade) and (max_grade is null or r.aid_grade_num <= max_grade)
      when grade_sys = 'snow' then r.snow_grade_num is not null and (min_grade is null or r.snow_grade_num >= min_grade) and (max_grade is null or r.snow_grade_num <= max_grade)
      else (grade_sys is null or grade_sys = '' or r.grade_system = grade_sys)
        and (min_grade is null or r.grade_num + 0 >= min_grade)
        and (max_grade is null or r.grade_num + 0 <= max_grade)
    end)
    and (min_stars is null or coalesce(r.stars, 0) = 0 or r.stars >= min_stars)
    and (min_pitches is null or coalesce(nullif(r.pitches, 0),
         case when r.discipline = 'bouldering' then 0 else 1 end) >= min_pitches)
    and (max_pitches is null or coalesce(nullif(r.pitches, 0),
         case when r.discipline = 'bouldering' then 0 else 1 end) <= max_pitches)
    and (min_length_m is null or r.length_m >= min_length_m)
    and (max_length_m is null or r.length_m <= max_length_m)
    and (min_gain_ft is null or route_gain_ft(r.gain_ft, r.itinerary) >= min_gain_ft)
    and (max_gain_ft is null or route_gain_ft(r.gain_ft, r.itinerary) <= max_gain_ft)
    and (min_trip_km is null or route_trip_km(r.dist_km, r.outing_shape, r.itinerary) >= min_trip_km)
    and (max_trip_km is null or route_trip_km(r.dist_km, r.outing_shape, r.itinerary) <= max_trip_km)
    and (g_on is null or route_grade_fits(r.discipline, r.grade_system, r.grade_num, r.rock_grade_num, r.ice_grade_num, r.mixed_grade_num, r.aid_grade_num, r.snow_grade_num, r.commitment, g_on, g_lo, g_hi))
    and (min_elev_ft is null or ra.elevation_ft >= min_elev_ft)
    and (max_elev_ft is null or ra.elevation_ft <= max_elev_ft)
    and (min_prom_ft is null or ra.prominence_ft >= min_prom_ft)
    and (not has_r or km_between(near_lat, near_lng, ra.lat, ra.lng) <= within_km)
  );
end
$function$;

-- routes_mountaineering_with_rock_is_alpine() · may call: anon, authenticated, public, service_role
CREATE OR REPLACE FUNCTION public.routes_mountaineering_with_rock_is_alpine()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  yds constant text := '(^|[^0-9.])5\.([0-9]|1[0-5])[abcd]?[+-]?([^0-9]|$)(?!\s*(mi|miles?|km|hrs?|hours?)\M)';
  hit boolean;
  ds jsonb;
begin
  ds := case when jsonb_typeof(new.disciplines) = 'array' then new.disciplines else null end;
  if new.discipline in ('mountaineering', 'scrambling') then
    hit := coalesce(new.grade, '') ~* yds or coalesce(new.rock_grade, '') ~* yds or coalesce(new.alpine_grade, '') ~* yds;
    if hit then
      new.discipline := 'alpine';
      if ds is not null then
        ds := coalesce((select jsonb_agg(d) from jsonb_array_elements(ds) d
          where d not in (to_jsonb('alpine'::text), to_jsonb('scrambling'::text), to_jsonb('scramble'::text))), '[]'::jsonb);
        ds := to_jsonb('alpine'::text) || ds;
      end if;
    end if;
  end if;
  -- The list is what the route page's badges and the discipline filters read, so it must name the primary.
  if ds is not null and jsonb_array_length(ds) > 0 and new.discipline is not null and not ds ? new.discipline then
    ds := to_jsonb(new.discipline) || ds;
  end if;
  if ds is not null then new.disciplines := ds; end if;
  return new;
end
$function$;

-- routes_pins_and_track_not_the_autopilots() · may call: service_role
CREATE OR REPLACE FUNCTION public.routes_pins_and_track_not_the_autopilots()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
begin
  if _is_review_bot(auth.uid())
     and (new.waypoints is distinct from old.waypoints or new.gpx is distinct from old.gpx) then
    raise exception 'the AI reviewer does not change a route''s pins or track' using errcode = '42501';
  end if;
  -- LOCKED PINS STAY WHERE THEY ARE for anyone signed in who is not the owner. The door this closes is
  -- the base check-in (0547): three climbers checking in at one spot move the Base pin through
  -- apply_route_base_consensus, which never asked whether the waypoints were locked, and by repeating it
  -- they walked a locked pin 900 m. The write is dropped, not refused, so the check-in itself still lands.
  -- The service key (research batches) has no auth.uid() and is not bound by this.
  if auth.uid() is not null and not is_owner()
     and new.waypoints is distinct from old.waypoints
     and route_field_level(old.id, 'waypoints') = 'high' then
    new.waypoints := old.waypoints;
  end if;
  return new;
end $function$;

-- routes_require_leaf() · may call: anon, authenticated, public, service_role
CREATE OR REPLACE FUNCTION public.routes_require_leaf()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
  begin
    if exists (select 1 from areas where parent_id = new.area_id) then
      raise exception 'route "%" must attach to a LEAF area; "%" has sub-areas',
        new.id, new.area_id;
    end if;
    return new;
  end $function$;

-- routes_with_named_lists() · may call: anon, authenticated, public, service_role
CREATE OR REPLACE FUNCTION public.routes_with_named_lists()
 RETURNS TABLE(id text, name text, area_id text, grade text, discipline text, pitches integer, stars numeric, lists text[], classic boolean)
 LANGUAGE sql
 STABLE
AS $function$
  select r.id, r.name, r.area_id, r.grade, r.discipline, r.pitches, r.stars, r.lists, r.classic
    from public.routes r
   where r.lists is not null
     and r.lists <> '{state_classics}'::text[]
   order by r.id
   limit 2000
$function$;

-- screen_after_insert() · may call: anon, authenticated, public, service_role
CREATE OR REPLACE FUNCTION public.screen_after_insert()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  v_kind    text := tg_argv[0];
  v_author  uuid := (to_jsonb(new) ->> tg_argv[1])::uuid;
  v_text    text := screening_text(tg_argv[0], to_jsonb(new));
  v_cat     text;
  v_url     text;
  v_secret  text;
  v_ts      text;
  v_headers jsonb := '{"Content-Type": "application/json"}'::jsonb;
begin
  if not screen_should_run(v_kind, tg_op, case when tg_op = 'UPDATE' then to_jsonb(old) end, to_jsonb(new)) then
    return null;
  end if;
  if new.moderation = 'held' and (tg_op = 'INSERT' or old.moderation = 'visible') then
    v_cat := screening_match(v_text);
    insert into user_reports (reporter, reporter_label, reported_id, reported_name, reason, detail, status,
                              target_kind, target_id, snapshot, snapshot_at)
    values (null, 'Automatic screening', v_author::text,
            (select case when pr.show_name and coalesce(pr.name, '') <> '' then pr.name
                         when coalesce(pr.username, '') <> '' then '@' || pr.username else 'A climber' end
               from profiles pr where pr.id = v_author),
            'Automatic screening: ' || coalesce(v_cat, 'flagged term'), 'Held before anyone else saw it.', 'open',
            v_kind, new.id::text, left(v_text, 8000), now());
    insert into moderation_actions (actor, action, target_kind, target_id, target_owner, note)
    values (null, 'auto_hold', v_kind, new.id::text, v_author, 'screening term: ' || coalesce(v_cat, '?'));
    return null;
  end if;
  select value into v_url from app_settings where key = 'screen_hook_url';
  if v_url is not null and new.moderation = 'visible' then
    begin
      select value into v_secret from app_secrets where key = 'screen_hook_secret';
      if v_secret is not null then
        -- clock_timestamp, not now(): now() is the transaction's start, which a long transaction
        -- would push toward the function's freshness limit.
        v_ts := floor(extract(epoch from clock_timestamp()))::bigint::text;
        v_headers := v_headers || jsonb_build_object(
          'x-screen-timestamp', v_ts,
          'x-screen-signature', encode(extensions.hmac(v_ts || '.' || v_kind || '.' || new.id::text, v_secret, 'sha256'), 'hex'));
      end if;
      perform net.http_post(url := v_url,
                            body := jsonb_build_object('kind', v_kind, 'id', new.id),
                            headers := v_headers);
    exception when others then
      -- Screening must never cost a climber their post.
      raise notice 'screen hook skipped: %', sqlerrm;
    end;
  end if;
  return null;
end;
$function$;

-- screen_floor() · may call: anon, authenticated, public, service_role
CREATE OR REPLACE FUNCTION public.screen_floor()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
begin
  if new.moderation = 'visible'
     and screen_should_run(tg_argv[0], tg_op, case when tg_op = 'UPDATE' then to_jsonb(old) end, to_jsonb(new))
     and screening_match(screening_text(tg_argv[0], to_jsonb(new))) is not null then
    new.moderation := 'held';
  end if;
  return new;
end;
$function$;

-- screen_should_run(p_kind text, p_op text, o jsonb, n jsonb) · may call: anon, authenticated, public, service_role
CREATE OR REPLACE FUNCTION public.screen_should_run(p_kind text, p_op text, o jsonb, n jsonb)
 RETURNS boolean
 LANGUAGE sql
 IMMUTABLE
AS $function$
  select case
    when p_kind = 'trip_report' and coalesce(n->>'trip_report_visibility', 'crew') = 'private' then false
    when p_op = 'INSERT' then true
    else screening_text(p_kind, n) is distinct from screening_text(p_kind, o)
         or (p_kind = 'trip_report' and coalesce(o->>'trip_report_visibility', 'crew') = 'private')
  end;
$function$;

-- screening_hold(p_kind text, p_id text, p_category text, p_reason text) · may call: service_role
CREATE OR REPLACE FUNCTION public.screening_hold(p_kind text, p_id text, p_category text, p_reason text)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare v_owner uuid; v_text text; v_row jsonb;
begin
  v_row := case p_kind
    when 'message'      then (select to_jsonb(x) from messages x       where id::text = p_id and moderation = 'visible')
    when 'crew_message' then (select to_jsonb(x) from crews_messages x where id::text = p_id and moderation = 'visible')
    when 'group_post'   then (select to_jsonb(x) from group_posts x    where id::text = p_id and moderation = 'visible')
    when 'group_event'  then (select to_jsonb(x) from group_events x   where id::text = p_id and moderation = 'visible')
    when 'comment'      then (select to_jsonb(x) from comments x       where id::text = p_id and moderation = 'visible')
    when 'trip_report'  then (select to_jsonb(x) from climb_logs x     where id::text = p_id and moderation = 'visible')
    when 'group'        then (select to_jsonb(x) from groups x         where id::text = p_id and moderation = 'visible')
    when 'topo'         then (select to_jsonb(x) from topos x          where id::text = p_id and moderation = 'visible')
    when 'topo_line'    then (select to_jsonb(x) from topo_lines x     where id::text = p_id and moderation = 'visible')
    when 'list'         then (select to_jsonb(x) from user_lists x     where id::text = p_id and moderation = 'visible')
  end;
  if v_row is null then return false; end if;     -- gone, or already held/removed
  v_text := screening_text(p_kind, v_row);
  v_owner := _set_content_moderation(p_kind, p_id, 'held');
  insert into user_reports (reporter, reporter_label, reported_id, reported_name, reason, detail, status,
                            target_kind, target_id, snapshot, snapshot_media, snapshot_at)
  values (null, 'Automatic screening', v_owner::text,
          (select case when pr.show_name and coalesce(pr.name, '') <> '' then pr.name
                       when coalesce(pr.username, '') <> '' then '@' || pr.username else 'A climber' end
             from profiles pr where pr.id = v_owner),
          'Automatic screening: ' || left(coalesce(p_category, 'flagged'), 60),
          nullif(left(coalesce(p_reason, ''), 500), ''), 'open',
          p_kind, p_id, left(v_text, 8000),
          case when p_kind = 'message' and coalesce(v_row->>'image_url', '') <> '' then jsonb_build_array(v_row->>'image_url')
               when p_kind in ('group_post', 'trip_report') then v_row->'photos' else null end,
          now());
  insert into moderation_actions (actor, action, target_kind, target_id, target_owner, note)
  values (null, 'auto_hold', p_kind, p_id, v_owner, 'model: ' || left(coalesce(p_category, '?'), 60));
  return true;
end;
$function$;

-- screening_match(t text) · may call: service_role
CREATE OR REPLACE FUNCTION public.screening_match(t text)
 RETURNS text
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select st.category from screening_terms st
   where t is not null
     and lower(t) ~ ('(^|[^a-z0-9])' || regexp_replace(st.term, '([.*+?^${}()|\[\]\\])', '\\\1', 'g') || '($|[^a-z0-9])')
   order by case st.category when 'threat' then 0 when 'self_harm' then 1 when 'hate' then 2 when 'sexual' then 3 else 4 end
   limit 1;
$function$;

-- screening_text(p_kind text, r jsonb) · may call: anon, authenticated, public, service_role
CREATE OR REPLACE FUNCTION public.screening_text(p_kind text, r jsonb)
 RETURNS text
 LANGUAGE sql
 IMMUTABLE
AS $function$
  select case p_kind
    when 'message'      then r->>'body'
    when 'crew_message' then r->>'body'
    when 'group_post'   then r->>'body'
    when 'group_event'  then concat_ws(E'\n', r->>'title', r->>'descr', r->>'location')
    when 'comment'      then r->>'text'
    when 'trip_report'  then concat_ws(E'\n', r->>'notes', r->>'beta', r->>'gear_beta', r->>'road_note', r->>'outcome_note', r->>'sun_note')
    when 'group'        then concat_ws(E'\n', r->>'name', r->>'blurb', r->>'location', r->>'welcome_text', r->>'announcement', r->>'mod_title',
                               (select string_agg(concat_ws(' ', l->>'label', l->>'url'), E'\n') from jsonb_array_elements(case when jsonb_typeof(r->'links') = 'array' then r->'links' else '[]'::jsonb end) l))
    when 'topo'         then concat_ws(E'\n', r->>'alt', r->>'photographer', r->>'caption')
    when 'topo_line'    then nullif(concat_ws(E'\n', r->>'label',
                               (select string_agg(v, E'\n') from jsonb_array_elements_text(case when jsonb_typeof(r->'variant_labels') = 'array' then r->'variant_labels' else '[]'::jsonb end) v where v <> ''),
                               (select string_agg(p->>'note', E'\n') from jsonb_array_elements(case when jsonb_typeof(r->'pins') = 'array' then r->'pins' else '[]'::jsonb end) p where coalesce(p->>'note', '') <> '')), '')
    when 'list'         then concat_ws(E'\n', r->>'name', r->>'description')
  end;
$function$;

-- search_canon(t text) · may call: anon, authenticated, public, service_role
CREATE OR REPLACE FUNCTION public.search_canon(t text)
 RETURNS text
 LANGUAGE sql
 IMMUTABLE PARALLEL SAFE
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select coalesce(string_agg(split_part(search_forms(u.w), ' ', 1), ' ' order by u.i), '')
    from unnest(string_to_array(search_clean(t), ' ')) with ordinality as u(w, i)
   where u.w <> ''
$function$;

-- search_clean(t text) · may call: anon, authenticated, public, service_role
CREATE OR REPLACE FUNCTION public.search_clean(t text)
 RETURNS text
 LANGUAGE sql
 IMMUTABLE PARALLEL SAFE
AS $function$
  -- A direction written in two parts is one word. Letters join only as a PAIR followed by a real
  -- word or the end: "N.E.R.F." and "S.W.A.W. Crack" are acronyms and stay apart.
  select regexp_replace(regexp_replace(
    btrim(regexp_replace(regexp_replace(replace(
    translate(lower(coalesce(t, '')),
      'áàâäãåāéèêëēíìîïīóòôöõøōúùûüūñçýÿ',
      'aaaaaaaeeeeeiiiiiooooooouuuuuncyy'),
    '&', ' and '),
    '[''’‘`´]', '', 'g'),
    '[^a-z0-9]+', ' ', 'g')),
    '(^| )(north|south) (east|west)(?= |$)', '\1\2\3', 'g'),
    '(^| )([ns]) ([ew])(?= [a-z0-9]{2}| *$)', '\1\2\3', 'g')
$function$;

-- search_forms(w text) · may call: anon, authenticated, public, service_role
CREATE OR REPLACE FUNCTION public.search_forms(w text)
 RETURNS text
 LANGUAGE sql
 IMMUTABLE PARALLEL SAFE
AS $function$
  select case w
    when 'mount' then 'mount mt'
    when 'mt' then 'mount mt'
    when 'mountain' then 'mountain mtn'
    when 'mtn' then 'mountain mtn'
    when 'mountains' then 'mountains mtns'
    when 'mtns' then 'mountains mtns'
    when 'saint' then 'saint st'
    when 'st' then 'saint st'
    when 'peak' then 'peak pk'
    when 'pk' then 'peak pk'
    when 'northeast' then 'northeast ne'
    when 'ne' then 'northeast ne'
    when 'northwest' then 'northwest nw'
    when 'nw' then 'northwest nw'
    when 'southeast' then 'southeast se'
    when 'se' then 'southeast se'
    when 'southwest' then 'southwest sw'
    when 'sw' then 'southwest sw'
    when 'n' then 'north n'
    when 's' then 'south s'
    when 'e' then 'east e'
    when 'w' then 'west w'
    when 'ridge' then 'ridge rdg'
    when 'rdg' then 'ridge rdg'
    when 'glacier' then 'glacier glac gl'
    when 'glac' then 'glacier glac gl'
    when 'gl' then 'glacier glac gl'
    when 'creek' then 'creek crk ck'
    when 'crk' then 'creek crk ck'
    when 'ck' then 'creek crk ck'
    when 'lake' then 'lake lk'
    when 'lk' then 'lake lk'
    when 'canyon' then 'canyon cyn'
    when 'cyn' then 'canyon cyn'
    when 'fork' then 'fork fk'
    when 'fk' then 'fork fk'
    when 'point' then 'point pt'
    when 'pt' then 'point pt'
    when 'road' then 'road rd'
    when 'rd' then 'road rd'
    when 'highway' then 'highway hwy'
    when 'hwy' then 'highway hwy'
    when 'trail' then 'trail trl'
    when 'trl' then 'trail trl'
    when 'avenue' then 'avenue ave'
    when 'ave' then 'avenue ave'
    when 'boulder' then 'boulder bldr'
    when 'bldr' then 'boulder bldr'
    when 'tower' then 'tower twr'
    when 'twr' then 'tower twr'
    when 'gully' then 'gully gulley'
    when 'gulley' then 'gully gulley'
    when 'couloir' then 'couloir coulior'
    when 'coulior' then 'couloir coulior'
    when 'direct' then 'direct dir'
    when 'dir' then 'direct dir'
    when 'variation' then 'variation var'
    when 'var' then 'variation var'
    when 'route' then 'route rte'
    when 'rte' then 'route rte'
    when 'extension' then 'extension ext'
    when 'ext' then 'extension ext'
    when 'alternate' then 'alternate alt'
    when 'alt' then 'alternate alt'
    when 'original' then 'original orig'
    when 'orig' then 'original orig'
    when 'section' then 'section sect'
    when 'sect' then 'section sect'
    when 'left' then 'left lt'
    when 'lt' then 'left lt'
    when 'right' then 'right rt'
    when 'rt' then 'right rt'
    when 'upper' then 'upper upr'
    when 'upr' then 'upper upr'
    when 'lower' then 'lower lwr'
    when 'lwr' then 'lower lwr'
    when 'middle' then 'middle mid'
    when 'mid' then 'middle mid'
    when 'center' then 'center ctr centre'
    when 'ctr' then 'center ctr centre'
    when 'centre' then 'center ctr centre'
    when 'first' then 'first 1st'
    when '1st' then 'first 1st'
    when 'second' then 'second 2nd'
    when '2nd' then 'second 2nd'
    when 'third' then 'third 3rd'
    when '3rd' then 'third 3rd'
    when 'fourth' then 'fourth 4th'
    when '4th' then 'fourth 4th'
    when 'fifth' then 'fifth 5th'
    when '5th' then 'fifth 5th'
    when 'doctor' then 'doctor dr'
    when 'dr' then 'doctor dr'
    when 'mister' then 'mister mr'
    when 'mr' then 'mister mr'
    when 'junior' then 'junior jr'
    when 'jr' then 'junior jr'
    when 'senior' then 'senior sr'
    when 'sr' then 'senior sr'
    when 'one' then 'one 1'
    when '1' then 'one 1'
    when 'two' then 'two 2'
    when '2' then 'two 2'
    when 'three' then 'three 3'
    when '3' then 'three 3'
    when 'four' then 'four 4'
    when '4' then 'four 4'
    when 'five' then 'five 5'
    when '5' then 'five 5'
    when 'six' then 'six 6'
    when '6' then 'six 6'
    when 'seven' then 'seven 7'
    when '7' then 'seven 7'
    when 'eight' then 'eight 8'
    when '8' then 'eight 8'
    when 'nine' then 'nine 9'
    when '9' then 'nine 9'
    when 'ten' then 'ten 10'
    when '10' then 'ten 10'
    when 'nne' then 'nne north northeast ne'
    when 'nnw' then 'nnw north northwest nw'
    when 'ene' then 'ene east northeast ne'
    when 'ese' then 'ese east southeast se'
    when 'sse' then 'sse south southeast se'
    when 'ssw' then 'ssw south southwest sw'
    when 'wnw' then 'wnw west northwest nw'
    when 'wsw' then 'wsw west southwest sw'
    else w end
$function$;

-- search_lead_pattern(q text) · may call: anon, authenticated, public, service_role
CREATE OR REPLACE FUNCTION public.search_lead_pattern(q text)
 RETURNS text
 LANGUAGE sql
 IMMUTABLE PARALLEL SAFE
AS $function$
  select '%' || w || '%'
    from unnest(string_to_array(search_clean(q), ' ')) as w
   where length(w) >= 3
   order by length(w) desc, w
   limit 1
$function$;

-- search_my_messages(q text, max_rows integer) · may call: authenticated, service_role
CREATE OR REPLACE FUNCTION public.search_my_messages(q text, max_rows integer DEFAULT 40)
 RETURNS TABLE(kind text, message_id uuid, target_id uuid, sender_id uuid, body text, created_at timestamp with time zone)
 LANGUAGE sql
 STABLE
 SET search_path TO 'public', 'pg_temp'
AS $function$
  with me as (select auth.uid() as uid),
  term as (
    select '%' || replace(replace(replace(btrim(coalesce(q, '')), '\', '\\'), '%', '\%'), '_', '\_') || '%' as pat,
           length(btrim(coalesce(q, ''))) as n
  ),
  hits as (
    select 'dm'::text as kind, m.id as message_id,
           case when m.sender_id = me.uid then m.recipient_id else m.sender_id end as target_id,
           m.sender_id, m.body, m.created_at
    from public.messages m, me, term
    where me.uid is not null and term.n >= 2
      and (m.sender_id = me.uid or m.recipient_id = me.uid)
      and m.body ilike term.pat
    union all
    select 'crew'::text, cm.id, cm.crew_id, cm.user_id, cm.body, cm.created_at
    from public.crews_messages cm, me, term
    where me.uid is not null and term.n >= 2
      and cm.body ilike term.pat
  )
  select h.kind, h.message_id, h.target_id, h.sender_id, h.body, h.created_at
  from hits h, me
  where not exists (
    select 1 from public.conversation_state cs
    where cs.user_id = me.uid and cs.kind = h.kind and cs.target_id = h.target_id
      and cs.cleared_before is not null and h.created_at <= cs.cleared_before
  )
  order by h.created_at desc
  limit least(greatest(coalesce(max_rows, 40), 1), 100);
$function$;

-- search_names_fuzzy(q text, lim integer) · may call: anon, authenticated, public, service_role
CREATE OR REPLACE FUNCTION public.search_names_fuzzy(q text, lim integer DEFAULT 8)
 RETURNS TABLE(kind text, id text, name text, path text, sim real)
 LANGUAGE sql
 STABLE
AS $function$
  with n as (select search_clean(q) as c)
  (select 'area'::text, a.id, a.name, a.path::text, word_similarity(n.c, a.name_search)
     from areas a, n
    where n.c <> '' and (n.c <% a.name_search or n.c % a.name_search)
      and word_similarity(n.c, a.name_search) >= 0.5 and coalesce(a.route_count, 0) > 0
    order by 5 desc, a.route_count desc nulls last
    limit lim)
  union all
  (select 'route'::text, r.id, r.name, null::text, word_similarity(n.c, r.name_search)
     from routes r, n
    where n.c <> '' and (n.c <% r.name_search or n.c % r.name_search)
      and word_similarity(n.c, r.name_search) >= 0.5
    order by 5 desc
    limit lim)
$function$;

-- search_norm(t text) · may call: anon, authenticated, public, service_role
CREATE OR REPLACE FUNCTION public.search_norm(t text)
 RETURNS text
 LANGUAGE sql
 IMMUTABLE PARALLEL SAFE
AS $function$
  select coalesce(string_agg(search_forms(u.w), ' ' order by u.i), '')
    from unnest(string_to_array(search_clean(t), ' ')) with ordinality as u(w, i)
   where u.w <> ''
$function$;

-- search_patterns(q text) · may call: anon, authenticated, public, service_role
CREATE OR REPLACE FUNCTION public.search_patterns(q text)
 RETURNS text[]
 LANGUAGE sql
 IMMUTABLE PARALLEL SAFE
AS $function$
  select coalesce(array_agg('%' || w || '%'), '{}')
    from unnest(string_to_array(search_clean(q), ' ')) as w
   where w <> ''
$function$;

-- set_account_standing(p_user uuid, p_status text, p_days integer, p_reason text, p_remove_content boolean, p_report uuid) · may call: authenticated, service_role
CREATE OR REPLACE FUNCTION public.set_account_standing(p_user uuid, p_status text, p_days integer DEFAULT NULL::integer, p_reason text DEFAULT NULL::text, p_remove_content boolean DEFAULT false, p_report uuid DEFAULT NULL::uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  uid  uuid := auth.uid();
  v_until timestamptz;
begin
  if not is_admin(uid) then
    raise exception 'only ClimbMatch Safety can change an account''s standing' using errcode = '42501';
  end if;
  if p_user is null or p_user = uid then
    raise exception 'choose another climber';
  end if;
  if is_admin(p_user) then
    raise exception 'an admin account cannot be suspended or banned from here';
  end if;
  if p_status not in ('active', 'suspended', 'banned') then
    raise exception 'unknown status: %', p_status;
  end if;
  if p_status <> 'active' and (p_reason is null or length(btrim(p_reason)) = 0) then
    raise exception 'give the reason the climber will be shown';
  end if;
  if p_status = 'suspended' then
    if p_days is null or p_days < 1 or p_days > 365 then
      raise exception 'a suspension lasts 1 to 365 days';
    end if;
    v_until := now() + make_interval(days => p_days);
  end if;

  insert into account_standing (user_id, status, until, reason, set_by, set_at)
  values (p_user, p_status, v_until, coalesce(nullif(btrim(p_reason), ''), 'Reinstated'), uid, now())
  on conflict (user_id) do update
    set status = excluded.status, until = excluded.until, reason = excluded.reason,
        set_by = excluded.set_by, set_at = excluded.set_at;

  -- The auth half: a ban refuses sign-in and refresh; anything else lifts it.
  update auth.users set banned_until = case when p_status = 'banned' then now() + interval '100 years' else null end
   where id = p_user;

  if p_remove_content and p_status <> 'active' then
    perform set_config('app.moderation_bypass', 'on', true);
    update messages       set moderation = 'removed' where sender_id  = p_user and moderation <> 'removed';
    update crews_messages set moderation = 'removed' where user_id    = p_user and moderation <> 'removed';
    update group_posts    set moderation = 'removed' where author     = p_user and moderation <> 'removed';
    update group_events   set moderation = 'removed' where host       = p_user and moderation <> 'removed';
    update comments       set moderation = 'removed' where user_id    = p_user and moderation <> 'removed';
    update climb_logs     set moderation = 'removed' where user_id    = p_user and moderation <> 'removed';
    update groups         set moderation = 'removed' where created_by = p_user and moderation <> 'removed';
    update topos          set moderation = 'removed' where created_by = p_user and moderation <> 'removed';
    update topo_lines     set moderation = 'removed' where created_by = p_user and moderation <> 'removed';
    update user_lists     set moderation = 'removed' where user_id    = p_user and moderation <> 'removed';
    update vouches        set moderation = 'removed' where from_id    = p_user and moderation <> 'removed';
    perform set_config('app.moderation_bypass', '', true);
    insert into moderation_actions (actor, action, target_kind, target_id, target_owner, report_id, note)
    values (uid, 'remove_all', 'account', p_user::text, p_user, p_report, 'everything they posted');
  end if;

  insert into moderation_actions (actor, action, target_kind, target_id, target_owner, report_id, note)
  values (uid, case p_status when 'banned' then 'ban' when 'suspended' then 'suspend' else 'reinstate' end,
          'account', p_user::text, p_user, p_report,
          coalesce(nullif(btrim(p_reason), ''), 'Reinstated') || case when p_days is not null and p_status = 'suspended' then ' (' || p_days || ' days)' else '' end);

  if p_status <> 'active' then
    update user_reports set status = 'actioned', reviewed_by = uid, reviewed_at = now()
     where status in ('open', 'reviewing') and (reported_id = p_user::text or id = p_report);
  end if;
end;
$function$;

-- set_contribution_standing(p_user uuid, p_status text, p_strikes integer, p_days integer, p_reason text) · may call: authenticated, service_role
CREATE OR REPLACE FUNCTION public.set_contribution_standing(p_user uuid, p_status text, p_strikes integer DEFAULT NULL::integer, p_days integer DEFAULT NULL::integer, p_reason text DEFAULT NULL::text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  uid uuid := auth.uid();
  v_until timestamptz;
  v_strikes int;
begin
  if not is_admin(uid) then raise exception 'only ClimbMatch Safety can change contribution standing' using errcode = '42501'; end if;
  if p_user is null or p_user = uid then raise exception 'choose another climber'; end if;
  if is_admin(p_user) then raise exception 'an admin account cannot be restricted from here'; end if;
  if p_status not in ('ok', 'warned', 'restricted', 'banned') then raise exception 'unknown status: %', p_status; end if;
  if p_status <> 'ok' and (p_reason is null or length(btrim(p_reason)) = 0) then
    raise exception 'give the reason the climber will be shown';
  end if;
  if p_status = 'restricted' then
    if p_days is not null and (p_days < 1 or p_days > 365) then raise exception 'a restriction lasts 1 to 365 days'; end if;
    v_until := now() + make_interval(days => coalesce(p_days, 90));
  end if;
  v_strikes := coalesce(p_strikes, case when p_status = 'ok' then 0 end);

  insert into contribution_standing (user_id, status, strikes, until, reason, set_by, set_at)
  values (p_user, p_status, coalesce(v_strikes, 0), v_until, coalesce(nullif(btrim(p_reason), ''), 'Reinstated'), uid, now())
  on conflict (user_id) do update
    set status = excluded.status, strikes = coalesce(v_strikes, contribution_standing.strikes),
        until = excluded.until, reason = excluded.reason, set_by = excluded.set_by, set_at = excluded.set_at;

  insert into moderation_actions (actor, action, target_kind, target_id, target_owner, note)
  values (uid, case p_status when 'banned' then 'contrib_ban' when 'restricted' then 'contrib_restrict'
                             when 'warned' then 'contrib_warn' else 'contrib_reinstate' end,
          'contributor', p_user::text, p_user,
          coalesce(nullif(btrim(p_reason), ''), 'Reinstated') || case when p_status = 'restricted' then ' (' || coalesce(p_days, 90) || ' days)' else '' end);

  if p_status = 'ok' then
    perform _notify(p_user, 'contribution_reinstated', 'You can edit route pages again',
      coalesce(nullif(btrim(p_reason), ''), 'Your contribution standing was reset.'), null);
  elsif p_status = 'restricted' then
    perform _notify(p_user, 'contribution_restricted', 'Route editing is paused for ' || coalesce(p_days, 90) || ' days',
      'Reason: ' || btrim(p_reason) || '. You can still flag something that looks wrong, and you can appeal from the edit sheet.', null);
  elsif p_status = 'banned' then
    perform _notify(p_user, 'contribution_banned', 'Route editing is closed for your account',
      'Reason: ' || btrim(p_reason) || '. You can appeal from the edit sheet.', null);
  else
    perform _notify(p_user, 'contribution_warning', 'A note about your route edits', 'Reason: ' || btrim(p_reason), null);
  end if;
end;
$function$;

-- set_crew_gear_count(p_crew_id uuid, p_user_id uuid, p_item text, p_count integer) · may call: authenticated, service_role
CREATE OR REPLACE FUNCTION public.set_crew_gear_count(p_crew_id uuid, p_user_id uuid, p_item text, p_count integer)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare n integer;
begin
  if auth.uid() is not null and not public.is_active_user(auth.uid()) then
    raise exception 'This account cannot post right now.' using errcode = '42501';
  end if;
  if auth.uid() is null then raise exception 'sign in to coordinate gear'; end if;
  if p_item is null or length(trim(p_item)) = 0 or length(p_item) > 80 then
    raise exception 'a gear item must be 1-80 characters'; end if;
  if p_count is null or p_count < 0 or p_count > 999 then
    raise exception 'a quantity must be 0-999'; end if;
  if not exists (select 1 from crew_members where crew_id = p_crew_id and user_id = auth.uid()
                  and (status = 'confirmed' or (status = 'pending' and p_user_id = auth.uid()))) then
    raise exception 'you are not in this crew'; end if;
  if p_count <= 1 then
    update crew_members set gear_counts = gear_counts - lower(p_item)
     where crew_id = p_crew_id and user_id = p_user_id and status in ('confirmed','pending');
    get diagnostics n = row_count;
    if n = 0 then raise exception 'that climber is not in this crew'; end if;
    return;
  end if;
  if not exists (select 1 from crew_members where crew_id = p_crew_id and user_id = p_user_id) then
    raise exception 'that climber is not in this crew'; end if;
  if not exists (select 1 from crew_members where crew_id = p_crew_id and user_id = p_user_id
                  and (status = 'confirmed' or (status = 'pending' and p_user_id = auth.uid()))) then
    raise exception 'that climber has not been confirmed in this crew'; end if;
  if not exists (select 1 from crew_members m, unnest(m.gear_extras) g
                  where m.crew_id = p_crew_id and lower(g) = lower(p_item)) then
    raise exception 'that item is not on this crew''s gear list'; end if;
  update crew_members set gear_counts = gear_counts || jsonb_build_object(lower(p_item), p_count)
   where crew_id = p_crew_id and user_id = p_user_id;
end;
$function$;

-- set_crew_gear_wanted(p_crew_id uuid, p_item text, p_count integer) · may call: authenticated, service_role
CREATE OR REPLACE FUNCTION public.set_crew_gear_wanted(p_crew_id uuid, p_item text, p_count integer)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
begin
  if auth.uid() is not null and not public.is_active_user(auth.uid()) then
    raise exception 'This account cannot post right now.' using errcode = '42501';
  end if;
  if auth.uid() is null then raise exception 'sign in to coordinate gear'; end if;
  if p_item is null or length(trim(p_item)) = 0 or length(p_item) > 80 then
    raise exception 'a gear item must be 1-80 characters'; end if;
  if p_count is not null and (p_count < 0 or p_count > 999) then
    raise exception 'a quantity must be 0-999'; end if;
  if not exists (select 1 from crew_members where crew_id = p_crew_id and user_id = auth.uid() and status = 'confirmed') then
    raise exception 'you are not in this crew'; end if;
  if not exists (select 1 from crew_members m, unnest(m.gear_extras) g
                  where m.crew_id = p_crew_id and lower(g) = lower(p_item)) then
    raise exception 'that item is not on this crew''s gear list'; end if;
  update crew_members
     set gear_wanted = case when coalesce(p_count, 0) = 0 then gear_wanted - lower(p_item)
                            else gear_wanted || jsonb_build_object(lower(p_item), p_count) end
   where crew_id = p_crew_id
     and exists (select 1 from unnest(gear_extras) g where lower(g) = lower(p_item));
end;
$function$;

-- set_name_search() · may call: anon, authenticated, public, service_role
CREATE OR REPLACE FUNCTION public.set_name_search()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
begin
  new.name_search := search_norm(new.name);
  return new;
end $function$;

-- set_reviewer(p_user uuid, p_on boolean) · may call: authenticated, service_role
CREATE OR REPLACE FUNCTION public.set_reviewer(p_user uuid, p_on boolean)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare uid uuid := auth.uid();
begin
  if not is_admin(uid) then raise exception 'only an admin can make someone a reviewer' using errcode = '42501'; end if;
  if not exists (select 1 from profiles where id = p_user) then raise exception 'no climber with id %', p_user; end if;
  update profiles set is_reviewer = coalesce(p_on, false) where id = p_user;
  insert into moderation_actions (actor, action, target_kind, target_id, target_owner, note)
  values (uid, case when p_on then 'grant_reviewer' else 'revoke_reviewer' end, 'profile', p_user::text, p_user, null);
end; $function$;

-- set_route_field_confidence(p_route_id text, p_field text, p_level text, p_reason text) · may call: authenticated, service_role
CREATE OR REPLACE FUNCTION public.set_route_field_confidence(p_route_id text, p_field text, p_level text, p_reason text DEFAULT NULL::text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare uid uuid := auth.uid();
begin
  if not is_admin(uid) or _is_review_bot(uid) then raise exception 'only ClimbMatch Safety can set a confidence level' using errcode = '42501'; end if;
  if not exists (select 1 from routes where id = p_route_id) then raise exception 'no route with id %', p_route_id; end if;
  if not exists (select 1 from contribution_fields where form_key = p_field) then raise exception 'unknown field: %', p_field; end if;
  if p_level is null then
    delete from route_field_confidence where route_id = p_route_id and field = p_field;
  else
    if p_level not in ('high', 'medium', 'low') then raise exception 'unknown level: %', p_level; end if;
    insert into route_field_confidence (route_id, field, level, reason, set_by, set_at)
    values (p_route_id, p_field, p_level, nullif(btrim(coalesce(p_reason, '')), ''), uid, now())
    on conflict (route_id, field) do update
      set level = excluded.level, reason = excluded.reason, set_by = excluded.set_by, set_at = excluded.set_at;
  end if;
  insert into moderation_actions (actor, action, target_kind, target_id, note)
  values (uid, case when p_level = 'high' then 'lock_field' else 'unlock_field' end, 'route_field',
          p_route_id || '/' || p_field, coalesce(p_level, 'computed') || coalesce(': ' || nullif(btrim(p_reason), ''), ''));
end;
$function$;

-- set_route_photo_caption(p_id uuid, p_caption text) · may call: authenticated, service_role
CREATE OR REPLACE FUNCTION public.set_route_photo_caption(p_id uuid, p_caption text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  v_uid uuid := auth.uid();
  v_cap text := nullif(btrim(coalesce(p_caption, '')), '');
  v_val jsonb;
begin
  if v_uid is null then
    raise exception 'Sign in to caption your photo.' using errcode = '42501';
  end if;
  if not is_active_user(v_uid) then
    raise exception 'This account cannot post right now.' using errcode = '42501';
  end if;
  if v_cap is not null and screening_match(v_cap) is not null then
    raise exception 'That caption can''t be posted. Please reword it.' using errcode = 'P0001';
  end if;
  update contributions
     set value = case when v_cap is null then value - 'caption'
                      else value || jsonb_build_object('caption', v_cap) end
   where id = p_id
     and kind = 'photo'
     and jsonb_typeof(value) = 'object'
     and contributor = v_uid::text
  returning value into v_val;
  if not found then
    raise exception 'Only the climber who posted this photo can caption it.' using errcode = '42501';
  end if;
  return v_val;
end;
$function$;

-- set_system_team_paused(p_paused boolean) · may call: authenticated, service_role
CREATE OR REPLACE FUNCTION public.set_system_team_paused(p_paused boolean)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
begin
  if not is_owner() then raise exception 'only the owner can pause the team' using errcode = '42501'; end if;
  update system_team
     set paused = coalesce(p_paused, false),
         paused_at = case when coalesce(p_paused, false) then now() else null end,
         paused_by = case when coalesce(p_paused, false) then auth.uid() else null end
   where id;
end; $function$;

-- set_vouch_hidden(p_vouch uuid, p_hidden boolean) · may call: authenticated, service_role
CREATE OR REPLACE FUNCTION public.set_vouch_hidden(p_vouch uuid, p_hidden boolean)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
begin
  if auth.uid() is not null and p_hidden is distinct from true and not public.is_active_user(auth.uid()) then
    raise exception 'This account cannot post right now.' using errcode = '42501';
  end if;
  if auth.uid() is null then raise exception 'sign in first' using errcode = '42501'; end if;
  update public.vouches
     set hidden_at = case when p_hidden then coalesce(hidden_at, now()) else null end
   where id = p_vouch and to_id = auth.uid();
  return found;
end $function$;

-- share_crew_itinerary(p_crew_id uuid, p_itinerary jsonb) · may call: authenticated, service_role
CREATE OR REPLACE FUNCTION public.share_crew_itinerary(p_crew_id uuid, p_itinerary jsonb)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  me uuid := auth.uid();
begin
  if auth.uid() is not null and p_itinerary is not null and not public.is_active_user(auth.uid()) then
    raise exception 'This account cannot post right now.' using errcode = '42501';
  end if;
  if me is null then
    raise exception 'sign in to share a plan' using errcode = '42501';
  end if;
  if not exists (
    select 1 from crews c
     where c.id = p_crew_id
       and (c.created_by = me
            or exists (select 1 from crew_members m
                        where m.crew_id = c.id and m.user_id = me and m.status = 'confirmed'))
  ) then
    raise exception 'only the organizer or a confirmed member can share a plan with this crew' using errcode = '42501';
  end if;
  if p_itinerary is not null and (jsonb_typeof(p_itinerary) <> 'object'
       or jsonb_typeof(p_itinerary->'days') <> 'array'
       or jsonb_array_length(p_itinerary->'days') = 0) then
    raise exception 'a plan needs at least one day' using errcode = '22023';
  end if;
  update crews
     set itinerary    = p_itinerary,
         itinerary_by = case when p_itinerary is null then null else me end
   where id = p_crew_id;
end;
$function$;

-- snow_grade_step(g text) · may call: anon, authenticated, public, service_role
CREATE OR REPLACE FUNCTION public.snow_grade_step(g text)
 RETURNS numeric
 LANGUAGE sql
 IMMUTABLE
AS $function$
  select case
    when g ~* '\msteep\s+snow' then 3
    when g ~* '\mmod(erate|\.)?\s+snow' then 2
    when g ~* '\measy\s+snow' then 1
  end::numeric
$function$;

-- stamp_policy_acceptance() · may call: anon, authenticated, public, service_role
CREATE OR REPLACE FUNCTION public.stamp_policy_acceptance()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
begin
  -- Only stamp when the client actually sent a version. A null must stay null rather than
  -- become now(), or an account that was never shown the Terms would be indistinguishable
  -- from one that was -- the fail-open coercion this repo keeps getting bitten by.
  -- Deliberately NOT the `?` jsonb-existence operator: `?` is a bind placeholder to several
  -- Postgres clients, so a file containing it can fail on the way in rather than in the
  -- database. `->>` returns null for a missing key, so coalesce covers absent and empty alike.
  if coalesce(new.raw_user_meta_data->>'terms_version', '') <> '' then
    update public.profiles
       set terms_accepted_version = new.raw_user_meta_data->>'terms_version',
           terms_accepted_at      = now()
     where id = new.id;
  end if;
  return new;
end; $function$;

-- state_classics(p_state_path text) · may call: anon, authenticated, public, service_role
CREATE OR REPLACE FUNCTION public.state_classics(p_state_path text)
 RETURNS TABLE(id text, name text, area_id text, grade text, discipline text, pitches integer, stars numeric, lists text[], classic boolean)
 LANGUAGE sql
 STABLE
AS $function$
  select r.id, r.name, r.area_id, r.grade, r.discipline, r.pitches, r.stars, r.lists, r.classic
    from routes r
    join areas a on a.id = r.area_id
   where r.lists is not null
     and r.lists @> array['state_classics']
     and a.path <@ p_state_path::ltree
   order by coalesce(r.classic_score, r.guide_stars, r.stars) desc nulls last, r.name
   limit 150
$function$;

-- state_trip_reports(p_state text, p_from text, p_to text, p_per_route integer) · may call: anon, authenticated, public, service_role
CREATE OR REPLACE FUNCTION public.state_trip_reports(p_state text, p_from text, p_to text, p_per_route integer DEFAULT 5)
 RETURNS TABLE(id uuid, user_id uuid, route_id text, crew_id uuid, discipline text, date_climbed date, stars integer, cond_tags text[], notes text, party_size integer, car_to_car_minutes integer, approach_minutes integer, climb_minutes integer, descent_minutes integer, snow_condition text, freezing_level_ft integer, water_level text, bug_pressure text, trail_condition text, protection_quality text, anchor_quality text, crowd_level text, belayed_by uuid, caught_fall boolean, photos jsonb, trip_report_visibility text, created_at timestamp with time zone, updated_at timestamp with time zone, fa_ascent boolean, developed boolean, beta text, gear_beta text, sun_vote text, sun_note text, outcome_reasons text[], outcome_note text, gpx_track jsonb, itinerary jsonb, tick_type text, temp_f integer, snow_depth text, seepage text, mud text, photo_taken_on date, photo_near_route boolean, road_note text, photo_hash text, rappel_count integer, rappel_longest_m integer, rappel_rope text, moderation text, nights_out integer, camp_names text[], summited boolean, pitches_climbed integer, grade_feel text)
 LANGUAGE sql
 STABLE
AS $function$
  select l.id, l.user_id, l.route_id, l.crew_id, l.discipline, l.date_climbed, l.stars,
         l.cond_tags, l.notes, l.party_size, l.car_to_car_minutes, l.approach_minutes,
         l.climb_minutes, l.descent_minutes, l.snow_condition, l.freezing_level_ft,
         l.water_level, l.bug_pressure, l.trail_condition, l.protection_quality, l.anchor_quality,
         l.crowd_level, l.belayed_by, l.caught_fall, l.photos, l.trip_report_visibility,
         l.created_at, l.updated_at, l.fa_ascent, l.developed, l.beta,
         l.gear_beta, l.sun_vote, l.sun_note, l.outcome_reasons, l.outcome_note, l.gpx_track,
         l.itinerary, l.tick_type, l.temp_f, l.snow_depth, l.seepage, l.mud,
         l.photo_taken_on, l.photo_near_route, l.road_note, l.photo_hash, l.rappel_count,
         l.rappel_longest_m, l.rappel_rope, l.moderation, l.nights_out, l.camp_names,
         l.summited, l.pitches_climbed, l.grade_feel
  from climb_logs l
  join (
    select x.id from (
      select l2.id,
             row_number() over (partition by l2.route_id order by l2.date_climbed desc nulls last, l2.created_at desc, l2.id) as rn
      from climb_logs l2
      join routes r on r.id = l2.route_id
      join areas ra on ra.id = r.area_id
      join areas root on root.id = p_state
      where l2.route_id between p_from and p_to
        and ra.path <@ root.path
        and l2.trip_report_visibility in ('public', 'crew', 'friends')
    ) x
    where x.rn <= least(greatest(coalesce(p_per_route, 5), 1), 20)
  ) k on k.id = l.id
$function$;

-- submit_trip_report(p_crew uuid, p_about uuid, p_outcome text) · may call: authenticated, service_role
CREATE OR REPLACE FUNCTION public.submit_trip_report(p_crew uuid, p_about uuid, p_outcome text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare me uuid := auth.uid(); d date; rid uuid; t date;
begin
  if auth.uid() is not null and not public.is_active_user(auth.uid()) then
    raise exception 'This account cannot post right now.' using errcode = '42501';
  end if;
  if me is null then raise exception 'sign in to file a trip report' using errcode = '42501'; end if;
  d := public.crew_trip_day(p_crew);
  if d is null then raise exception 'this crew has no agreed day' using errcode = '22023'; end if;
  t := public.crew_trip_local_today(p_crew);
  if t < d then raise exception 'reports for this trip open on its day' using errcode = '22023'; end if;
  if t > d + 14 then raise exception 'trip reports close 14 days after the trip' using errcode = '22023'; end if;
  if not public.crew_trip_was_on(p_crew, me, d) then raise exception 'only the climbers on the trip can report on it' using errcode = '42501'; end if;
  if p_outcome = 'called_off' then
    if p_about is not null then raise exception 'calling off a trip names nobody' using errcode = '22023'; end if;
    delete from public.crew_trip_reports where trip_crew = p_crew and trip_date = d and reporter_id = me;
    insert into public.crew_trip_reports (crew_id, trip_crew, reporter_id, about_id, trip_date, outcome) values (p_crew, p_crew, me, null, d, 'called_off')
      returning id into rid;
    return rid;
  end if;
  if p_outcome not in ('on_time','late','cancelled_early','cancelled_late','no_show') then
    raise exception 'unknown outcome %', p_outcome using errcode = '22023';
  end if;
  if p_about is null or p_about = me then raise exception 'a report is about one crewmate' using errcode = '22023'; end if;
  if not public.crew_trip_on_roster(p_crew, p_about, d) then raise exception 'they were not on this crew' using errcode = '42501'; end if;
  delete from public.crew_trip_reports where trip_crew = p_crew and trip_date = d and reporter_id = me and about_id is null;
  select id into rid from public.crew_trip_reports where trip_crew = p_crew and trip_date = d and reporter_id = me and about_id = p_about;
  if rid is null then
    insert into public.crew_trip_reports (crew_id, trip_crew, reporter_id, about_id, trip_date, outcome) values (p_crew, p_crew, me, p_about, d, p_outcome)
      returning id into rid;
  else
    update public.crew_trip_reports set outcome = p_outcome, updated_at = now() where id = rid and outcome is distinct from p_outcome;
  end if;
  return rid;
end $function$;

-- take_back_system_fix(p_id uuid) · may call: authenticated, service_role
CREATE OR REPLACE FUNCTION public.take_back_system_fix(p_id uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
begin
  if not is_owner() then raise exception 'only the owner can take a fix back' using errcode = '42501'; end if;
  update system_incidents
     set take_back_at = now(), take_back_by = auth.uid(), updated_at = now()
   where id = p_id and fix_url is not null and take_back_at is null and state in ('live', 'fixed');
  if not found then raise exception 'that fix is not live, or was already taken back'; end if;
end; $function$;

-- topo_line_route_at_topo_place() · may call: anon, authenticated, public, service_role
CREATE OR REPLACE FUNCTION public.topo_line_route_at_topo_place()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  t_area text;
  t_route text;
  r_area text;
begin
  -- A catalog job (a fold re-pointing lines at the route it keeps) is not a climber drawing.
  if coalesce(current_setting('role', true), 'none') not in ('authenticated', 'anon') then return new; end if;
  select area_id, route_id into t_area, t_route from public.topos where id = new.topo_id;
  if not found then
    raise exception 'That topo photo does not exist.' using errcode = 'foreign_key_violation';
  end if;
  if new.route_id is not distinct from t_route then return new; end if;
  select area_id into r_area from public.routes where id = new.route_id;
  if not found then
    raise exception 'That climb does not exist.' using errcode = 'foreign_key_violation';
  end if;
  if r_area is distinct from t_area then
    raise exception 'A line on this photo has to be for a climb at the same place the photo was posted from.'
      using errcode = 'check_violation';
  end if;
  return new;
end;
$function$;

-- topo_place_keeps_its_lines() · may call: anon, authenticated, public, service_role
CREATE OR REPLACE FUNCTION public.topo_place_keeps_its_lines()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
begin
  -- Only a CLIMBER moving their own photo (topos own update) is checked; a fold moves photos with
  -- their area on purpose.
  if coalesce(current_setting('role', true), 'none') not in ('authenticated', 'anon') then return new; end if;
  -- Only a change of PLACE: route_id alone changes when the photo's route is deleted or renamed.
  if new.area_id is not distinct from old.area_id then return new; end if;
  -- Every line at the photo's place now, HELD ones included (definer: 0492's policy does not hide them).
  if exists (
    select 1 from public.topo_lines l
    join public.routes r on r.id = l.route_id
    where l.topo_id = new.id
      and l.route_id is distinct from new.route_id
      and r.area_id = old.area_id
      and r.area_id is distinct from new.area_id
  ) then
    raise exception 'Climbs at the place this photo was posted from are drawn on it, so it cannot move to another place.'
      using errcode = 'check_violation';
  end if;
  return new;
end;
$function$;

-- transfer_group_ownership(gid uuid, new_owner uuid) · may call: authenticated, service_role
CREATE OR REPLACE FUNCTION public.transfer_group_ownership(gid uuid, new_owner uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare me uuid := auth.uid();
begin
  if not is_group_owner(gid) then
    raise exception 'Only the group’s owner can hand it over' using errcode = '42501';
  end if;
  if new_owner is null or new_owner = me then
    raise exception 'Pick another member to hand the group to' using errcode = '22023';
  end if;
  if not exists (select 1 from group_members m where m.group_id = gid and m.user_id = new_owner and m.status = 'active') then
    raise exception 'They have to be a member of the group first' using errcode = 'P0002';
  end if;
  if not private.is_active_user(new_owner) then
    raise exception 'That climber can’t run a group right now' using errcode = '22023';
  end if;
  update group_members set role = 'owner' where group_id = gid and user_id = new_owner;
  update group_members set role = 'moderator' where group_id = gid and user_id = me;
end $function$;

-- trg_apply_agreed_grade() · may call: service_role
CREATE OR REPLACE FUNCTION public.trg_apply_agreed_grade()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
begin
  if new.kind = 'field' and new.field = 'grade' and new.route_id is not null and new.status = 'approved' then
    perform apply_agreed_grade(new.route_id);
  end if;
  return new;
end;
$function$;

-- trg_apply_approved_area_field() · may call: service_role
CREATE OR REPLACE FUNCTION public.trg_apply_approved_area_field()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
begin
  if new.kind = 'field' and new.area_id is not null and new.route_id is null and new.field is not null then
    perform apply_approved_area_field(new.area_id, new.field);
  end if;
  return new;
end;
$function$;

-- trg_apply_approved_route_field() · may call: service_role
CREATE OR REPLACE FUNCTION public.trg_apply_approved_route_field()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
begin
  if new.kind = 'field' and new.route_id is not null and new.field is not null then
    perform apply_approved_route_field(new.route_id, new.field);
  end if;
  return new;
end;
$function$;

-- trg_capture_prior_value() · may call: service_role
CREATE OR REPLACE FUNCTION public.trg_capture_prior_value()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare col text; cur jsonb; lp jsonb; lraw jsonb;
begin
  if new.kind = 'field' and old.status = 'pending' and new.status = 'approved' and new.field is not null then
    if new.route_id is not null then
      new.prior_value := jsonb_build_object('v', route_field_page_value(new.route_id, new.field));
      -- 0642: the column a written field lands in, as it is now. The GRADE is kept the same way (its
      -- column is written by apply_agreed_grade): prior_value is the PAGE's value, which is the previous
      -- approval's, so two grade approvals taken back older-first used to leave the withdrawn older grade
      -- in the column. prior_column carries the column's own original forward instead.
      col := case when new.field = 'grade' then 'grade' else _route_field_column(new.field) end;
      if col is not null then
        cur := _route_column_value(new.route_id, col);
        -- The column's ORIGINAL value is the one the OLDEST approval still standing recorded, and it is
        -- carried forward while the column holds ANY standing approval's write. (Carried from the latest
        -- approval only, an approval the column refused in the middle of a stack broke the chain, and the
        -- next one recorded an earlier approval's value as "the original".)
        select c.prior_column into lp
          from contributions c
         where c.id <> new.id and c.route_id = new.route_id and c.kind = 'field' and c.field = new.field
           and c.status = 'approved' and c.prior_column is not null
         order by c.reviewed_at asc nulls first, c.created_at asc
         limit 1;
        if lp is not null and exists (
             select 1 from contributions c
              where c.id <> new.id and c.route_id = new.route_id and c.kind = 'field' and c.field = new.field
                and c.status = 'approved'
                and (case when new.field = 'grade' then coalesce(c.applied_value, c.value)
                          else _route_field_to_column(new.field, coalesce(c.applied_value, c.value)) end) is not distinct from cur) then
          new.prior_column := lp;                              -- the column holds a standing approval's write
        else
          new.prior_column := jsonb_build_object('v', cur);
        end if;
      end if;
    elsif new.area_id is not null then
      new.prior_value := jsonb_build_object('v', _area_field_value(new.area_id, new.field));
    end if;
  end if;
  return new;
end $function$;

-- trg_prior_column_is_not_the_senders() · may call: service_role
CREATE OR REPLACE FUNCTION public.trg_prior_column_is_not_the_senders()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
begin
  new.prior_column := null;
  return new;
end $function$;

-- try_jsonb(t text) · may call: service_role
CREATE OR REPLACE FUNCTION public.try_jsonb(t text)
 RETURNS jsonb
 LANGUAGE plpgsql
 IMMUTABLE
 SET search_path TO 'public', 'pg_temp'
AS $function$
begin
  if t is null or t !~ '^\s*\{' then return null; end if;
  return t::jsonb;
exception when others then return null;
end $function$;

-- unban_group_member(gid uuid, who uuid) · may call: authenticated, service_role
CREATE OR REPLACE FUNCTION public.unban_group_member(gid uuid, who uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
begin
  if auth.uid() is not null and not public.is_active_user(auth.uid()) then
    raise exception 'This account cannot post right now.' using errcode = '42501';
  end if;
  if not is_group_manager(gid) then
    raise exception 'Only the group’s organizer or a moderator can lift a ban' using errcode = '42501';
  end if;
  delete from group_bans where group_id = gid and user_id = who;
  if not found then raise exception 'They aren’t banned from this group' using errcode = 'P0002'; end if;
end $function$;

-- upcoming_group_events_in_area(aid text, max_rows integer) · may call: authenticated, service_role
CREATE OR REPLACE FUNCTION public.upcoming_group_events_in_area(aid text, max_rows integer DEFAULT 10)
 RETURNS TABLE(id uuid, group_id uuid, group_name text, title text, event_date date, event_time text, area_id text, area_name text)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select e.id, e.group_id, g.name, e.title, e.event_date, e.event_time, e.area_id, a.name
  from public.areas root
  join public.areas a on a.path <@ root.path
  join public.group_events e on e.area_id = a.id
  join public.groups g on g.id = e.group_id
  where auth.uid() is not null
    and root.id = aid
    and g.visibility = 'public' and g.moderation = 'visible'
    and e.moderation = 'visible'
    and e.event_date >= current_date - 1
    and not exists (select 1 from public.group_bans b where b.group_id = g.id and b.user_id = auth.uid())
  order by e.event_date, e.id
  limit least(greatest(coalesce(max_rows, 10), 1), 50);
$function$;

-- update_climb_logs_timestamp() · may call: anon, authenticated, public, service_role
CREATE OR REPLACE FUNCTION public.update_climb_logs_timestamp()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
begin
  new.updated_at = now();
  return new;
end;
$function$;

-- update_crews_messages_timestamp() · may call: anon, authenticated, public, service_role
CREATE OR REPLACE FUNCTION public.update_crews_messages_timestamp()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
begin
  new.updated_at = now();
  return new;
end;
$function$;

-- user_top_contributor_areas(p_uid text) · may call: anon, authenticated, public, service_role
CREATE OR REPLACE FUNCTION public.user_top_contributor_areas(p_uid text)
 RETURNS TABLE(area_id text, name text)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  with mine as (
    select distinct cp.area_path as path from contribution_points() cp where cp.contributor = p_uid
  ),
  anc as (
    select distinct pa.id, pa.name, nlevel(pa.path) as lv
    from areas pa join mine m on pa.path @> m.path
  ),
  ranked as (
    select a.id, a.name, a.lv, t.contributor, t.n,
           rank() over (partition by a.id order by t.n desc) as rk,
           count(*) over (partition by a.id) as k
    from anc a cross join lateral area_top_contributors(a.id, 100000) t
  )
  select id, name from ranked
  where rk = 1 and k > 1 and n >= 10 and contributor = p_uid
  order by lv desc, name;
$function$;

-- verified_user_ids(p_ids uuid[]) · may call: authenticated, service_role
CREATE OR REPLACE FUNCTION public.verified_user_ids(p_ids uuid[])
 RETURNS SETOF uuid
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select distinct v.user_id
    from public.verification_records v
   where v.user_id = any(p_ids)
     and v.verification_type = 'email'
     and v.status = 'verified'
     and (v.expires_at is null or v.expires_at > now())
   limit 500;
$function$;

-- verify_my_email() · may call: authenticated, service_role
CREATE OR REPLACE FUNCTION public.verify_my_email()
 RETURNS verification_records
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare rec public.verification_records; proof timestamptz;
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  select to_timestamp(max((a->>'timestamp')::bigint)) into proof
    from jsonb_array_elements(coalesce(auth.jwt()->'amr', '[]'::jsonb)) a
   where a->>'method' in ('otp', 'magiclink', 'recovery', 'email/signup')
     and (a->>'timestamp') ~ '^[0-9]+$';
  if proof is null or proof < now() - interval '30 minutes' then
    raise exception 'email_not_proven' using hint = 'Sign in with the code or link from your email first.';
  end if;
  insert into public.verification_records (user_id, verification_type, status, verified_at)
       values (auth.uid(), 'email', 'verified', proof)
  on conflict (user_id, verification_type)
       do update set status = 'verified', verified_at = proof
    returning * into rec;
  return rec;
end; $function$;

-- vouch_climbs_with(p_user uuid) · may call: authenticated, service_role
CREATE OR REPLACE FUNCTION public.vouch_climbs_with(p_user uuid)
 RETURNS TABLE(kind text, log_id uuid, crew_id uuid, climbed_on date, route_id text, area_id text, place text)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  with me as (select auth.uid() as u),
  ok as (
    select me.u from me
     where me.u is not null and p_user is not null and p_user <> me.u
       and not exists (select 1 from public.blocked_users b
                        where (b.blocker = me.u and b.blocked = p_user) or (b.blocker = p_user and b.blocked = me.u))
  ),
  mine as (
    select m.crew_id from public.crew_members m, ok where m.user_id = ok.u
    union
    select x.crew_id from public.crew_departures x, ok where x.user_id = ok.u
  )
  select * from (
    select 'log'::text, l.id, null::uuid, l.date_climbed, l.route_id, null::text, r.name
      from ok
      join public.climb_logs l on l.user_id = ok.u and private.vouch_log_ok(l.id, ok.u, p_user)
      left join public.routes r on r.id = l.route_id
    union all
    select 'trip'::text, null::uuid, c.id, t.d, c.route_id, c.area_id, coalesce(r.name, a.name)
      from ok
      join public.crews c on c.id in (select crew_id from mine)
      cross join lateral (select public.crew_trip_day(c.id) as d) t
      left join public.routes r on r.id = c.route_id
      left join public.areas a on a.id = c.area_id
     where t.d is not null
       and now() >= public.crew_trip_start(c.id, t.d + 1)
       and public.crew_trip_was_on(c.id, ok.u, t.d)
       and public.crew_trip_was_on(c.id, p_user, t.d)
       and private.vouch_trip_ok(c.id, t.d, ok.u, p_user)
  ) s(kind, log_id, crew_id, climbed_on, route_id, area_id, place)
  order by climbed_on desc
  limit 50;
$function$;

-- vouch_keep_marks() · may call: service_role
CREATE OR REPLACE FUNCTION public.vouch_keep_marks()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
begin
  -- Not while either account is being deleted: the vouch is going because they are.
  if exists (select 1 from public.profiles p where p.id = old.from_id)
     and exists (select 1 from public.profiles p where p.id = old.to_id) then
    insert into public.vouch_marks (from_id, to_id, vouch_id, hidden_at, moderation)
    values (old.from_id, old.to_id, old.id, old.hidden_at, old.moderation)
    on conflict (from_id, to_id) do update set vouch_id = excluded.vouch_id, hidden_at = excluded.hidden_at, moderation = excluded.moderation;
  end if;
  return old;
end $function$;

-- vouch_rules() · may call: service_role
CREATE OR REPLACE FUNCTION public.vouch_rules()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare me uuid := auth.uid(); j jsonb; d date; climb_changed boolean; words_changed boolean; mark record;
begin
  -- Migrations and service-key maintenance carry no caller; the rules bind climbers.
  if me is null then return new; end if;

  if tg_op = 'INSERT' then
    new.created_at := now(); new.updated_at := null; new.hidden_at := null; new.moderation := 'visible';
    new.trip_route_id := null; new.trip_area_id := null;
    -- The id is the database's to give, never the client's: reports and appeals point at a vouch by its id, and a
    -- voucher who could choose one could post under the id of a withdrawn vouch of another pair.
    new.id := gen_random_uuid();
    -- ...except what the last vouch between these two carried when it was withdrawn (vouch_marks).

    select m.vouch_id, m.hidden_at, m.moderation into mark from public.vouch_marks m where m.from_id = new.from_id and m.to_id = new.to_id;
    if found then
      new.id := mark.vouch_id; new.hidden_at := mark.hidden_at; new.moderation := mark.moderation;
      delete from public.vouch_marks m where m.from_id = new.from_id and m.to_id = new.to_id;
    end if;
    climb_changed := true; words_changed := true;
  else
    if new.from_id is distinct from old.from_id or new.to_id is distinct from old.to_id or new.created_at is distinct from old.created_at then
      raise exception 'a vouch cannot be moved to another climber' using errcode = '42501';
    end if;
    climb_changed := new.log_id is distinct from old.log_id or new.trip_crew is distinct from old.trip_crew or new.trip_date is distinct from old.trip_date;
    words_changed := new.reason is distinct from old.reason;
    -- Hiding, un-hiding and a team take-down change neither; they arrive through definer functions.
    if not climb_changed and not words_changed then return new; end if;
    -- A climb that goes away (the log's ON DELETE SET NULL lands here, as whoever deleted the log) leaves the vouch
    -- needing a climb. That is always allowed, or a vouch would stop its own log being deleted.
    if climb_changed and not words_changed and new.log_id is null and new.trip_crew is null then
      new.trip_route_id := null; new.trip_area_id := null;
      return new;
    end if;
    if me <> new.from_id then raise exception 'only its voucher can change a vouch' using errcode = '42501'; end if;
    new.updated_at := now();
  end if;

  if not private.is_active_user(new.from_id) then
    raise exception 'your account cannot post right now' using errcode = '42501';
  end if;
  -- One message for a block in either direction: nothing tells a blocked climber that they are.
  if exists (select 1 from public.blocked_users b
              where (b.blocker = new.from_id and b.blocked = new.to_id) or (b.blocker = new.to_id and b.blocked = new.from_id)) then
    raise exception 'you cannot vouch for this climber' using errcode = '42501';
  end if;

  if climb_changed and (tg_op = 'INSERT' or new.log_id is not null or new.trip_crew is not null) then
    if new.log_id is not null then
      if not private.vouch_log_ok(new.log_id, new.from_id, new.to_id) then
        raise exception 'a vouch rests on a climb you logged with them' using errcode = '22023';
      end if;
      new.trip_route_id := null; new.trip_area_id := null;
    elsif new.trip_crew is not null then
      d := public.crew_trip_day(new.trip_crew);
      if d is null or new.trip_date is distinct from d
         or now() < public.crew_trip_start(new.trip_crew, d + 1)
         or not public.crew_trip_was_on(new.trip_crew, new.from_id, d)
         or not public.crew_trip_was_on(new.trip_crew, new.to_id, d)
         or not private.vouch_trip_ok(new.trip_crew, d, new.from_id, new.to_id) then
        raise exception 'a vouch rests on a crew trip you were both on, once its day has passed' using errcode = '22023';
      end if;
      select c.route_id, c.area_id into new.trip_route_id, new.trip_area_id from public.crews c where c.id = new.trip_crew;
    else
      raise exception 'a vouch needs a climb you did together' using errcode = '22023';
    end if;
  end if;

  if words_changed then
    j := public.try_jsonb(new.reason);
    -- Every term is coalesced: a key the vouch does not carry compares as NULL, and `not (false or NULL)` is NULL,
    -- which an IF reads as "do not raise". check:vouch-rules caught an empty vouch getting through that way.
    if not (
         (j is null and btrim(coalesce(new.reason, '')) <> '')                    -- plain words, the oldest shape
      or coalesce(j ->> 'wouldClimbAgain', '') = 'true'
      or btrim(coalesce(j ->> 'text', '')) <> ''
      or coalesce(jsonb_typeof(j -> 'skills') = 'array' and jsonb_array_length(j -> 'skills') > 0, false)
      or exists (select 1 from jsonb_each_text(case when jsonb_typeof(j -> 'ratings') = 'object' then j -> 'ratings' else '{}'::jsonb end) e
                  where e.value ~ '^[1-5](\.\d+)?$')
    ) then
      raise exception 'a vouch says at least one thing' using errcode = '22023';
    end if;
    if char_length(new.reason) > 8000 then raise exception 'that vouch is too long' using errcode = '22023'; end if;
  end if;
  return new;
end $function$;

-- vouchable_among(p_ids uuid[]) · may call: authenticated, service_role
CREATE OR REPLACE FUNCTION public.vouchable_among(p_ids uuid[])
 RETURNS SETOF uuid
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select u.id
    from (select distinct x as id from unnest(p_ids[1:200]) x) u
   where auth.uid() is not null and u.id <> auth.uid()
     and exists (select 1 from public.vouch_climbs_with(u.id));
$function$;

-- vouches_about(p_user uuid) · may call: authenticated, service_role
CREATE OR REPLACE FUNCTION public.vouches_about(p_user uuid)
 RETURNS TABLE(id uuid, from_id uuid, to_id uuid, reason text, created_at timestamp with time zone, updated_at timestamp with time zone, hidden boolean, climb_route_id text, climb_area_id text, climb_name text, climb_month date)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select v.id, v.from_id, v.to_id, v.reason, v.created_at, v.updated_at, v.hidden_at is not null and p_user = auth.uid(),
         coalesce(l.route_id, v.trip_route_id), v.trip_area_id, coalesce(r.name, a.name),
         date_trunc('month', coalesce(l.date_climbed, v.trip_date))::date
    from public.vouches v
    left join public.climb_logs l on l.id = v.log_id
    left join public.routes r on r.id = coalesce(l.route_id, v.trip_route_id)
    left join public.areas a on a.id = v.trip_area_id
   where auth.uid() is not null and v.to_id = p_user
     and private.vouch_live(v)
     -- A hidden vouch is still handed to the climber it is about (marked hidden) and to its own VOUCHER (not marked):
     -- "the voucher is not told" has to hold on the receiver's profile too, where a vouch of theirs gone missing, with
     -- their own list saying nothing is wrong, could only mean it was hidden.
     and (v.hidden_at is null or p_user = auth.uid() or v.from_id = auth.uid())
     and not profile_owner_blocked_me(p_user)
   order by v.created_at desc
   limit 500;
$function$;

-- vouches_given() · may call: authenticated, service_role
CREATE OR REPLACE FUNCTION public.vouches_given()
 RETURNS TABLE(id uuid, to_id uuid, reason text, created_at timestamp with time zone, updated_at timestamp with time zone, needs_climb boolean, removed boolean, held boolean, log_id uuid, trip_crew uuid, trip_date date, climb_route_id text, climb_area_id text, climb_name text, climb_on date)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select v.id, v.to_id, v.reason, v.created_at, v.updated_at, not private.vouch_backed(v), v.moderation = 'removed', v.moderation = 'held',
         case when private.vouch_backed(v) then v.log_id end, v.trip_crew, v.trip_date,
         case when private.vouch_backed(v) then coalesce(l.route_id, v.trip_route_id) end, v.trip_area_id,
         case when private.vouch_backed(v) then coalesce(r.name, a.name) end,
         case when private.vouch_backed(v) then coalesce(l.date_climbed, v.trip_date) end
    from public.vouches v
    left join public.climb_logs l on l.id = v.log_id and l.user_id = v.from_id
    left join public.routes r on r.id = coalesce(l.route_id, v.trip_route_id)
    left join public.areas a on a.id = v.trip_area_id
   where auth.uid() is not null and v.from_id = auth.uid()
   order by v.created_at desc
   limit 500;
$function$;

-- withdraw_approval(p_id uuid, p_reason text) · may call: authenticated, service_role
CREATE OR REPLACE FUNCTION public.withdraw_approval(p_id uuid, p_reason text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  uid uuid := auth.uid();
  c contributions%rowtype;
  v_reason text := nullif(btrim(coalesce(p_reason, '')), '');
  is_area boolean;
  left_approved boolean;
  prior jsonb;
  conv record;
  place text; flabel text;
  col text;
  rr record; v jsonb; wrote boolean;
begin
  if not can_review(uid) then raise exception 'only ClimbMatch can take back an approval' using errcode = '42501'; end if;
  if v_reason is null or char_length(v_reason) < 10 then
    raise exception 'give the reason the climber will be shown (at least 10 characters)';
  end if;
  select * into c from contributions where id = p_id for update;
  if not found then raise exception 'no contribution with id %', p_id; end if;
  if c.kind <> 'field' or c.field is null then raise exception 'only a field edit can be taken back (this is %)', c.kind; end if;
  if c.status <> 'approved' then raise exception 'contribution % is %, not approved', p_id, c.status; end if;
  is_area := c.area_id is not null and c.route_id is null;

  select exists (select 1 from contributions x
                  where x.id <> c.id and x.kind = 'field' and x.status = 'approved' and x.field = c.field
                    and x.route_id is not distinct from c.route_id and x.area_id is not distinct from c.area_id)
    into left_approved;

  -- Fields written to their table need the earlier value when nothing approved is left to fall back on.
  if not left_approved and (is_area or c.field = 'grade') and c.prior_value is null then
    raise exception 'This approval was made before ClimbMatch kept the earlier value, so it can''t be undone automatically. Use Edit value to set the right one.';
  end if;

  update contributions
     set status = 'rejected', reviewed_by = uid, reviewed_at = now(),
         review_note = left('Approval taken back: ' || v_reason, 2000)
   where id = c.id;

  -- An approval made before 0642 recorded no column value. If one is still standing it is about to be
  -- written into the column for the first time (re-applied below), so hand it the original this approval
  -- recorded: otherwise taking THAT one back later could not put the column back.
  if not is_area and c.prior_column is not null then
    update contributions x set prior_column = c.prior_column
     where x.id <> c.id and x.route_id = c.route_id and x.kind = 'field' and x.field = c.field
       and x.status = 'approved' and x.prior_column is null;
  end if;

  if is_area then
    if left_approved then
      perform apply_approved_area_field(c.area_id, c.field);
    else
      prior := c.prior_value -> 'v';
      update areas set
        blurb         = case when c.field = 'blurb'         then prior #>> '{}' else blurb end,
        approach      = case when c.field = 'approach'      then prior #>> '{}' else approach end,
        approach_min  = case when c.field = 'approach_min'  then (prior #>> '{}')::int else approach_min end,
        parking_note  = case when c.field = 'parking_note'  then prior #>> '{}' else parking_note end,
        rock          = case when c.field = 'rock'          then prior #>> '{}' else rock end,
        aspect        = case when c.field = 'aspect'        then prior #>> '{}' else aspect end,
        elevation_ft  = case when c.field = 'elevation_ft'  then (prior #>> '{}')::int else elevation_ft end,
        season_months = case when c.field = 'season_months' then
                          (select array_agg((x #>> '{}')::smallint order by (x #>> '{}')::smallint) from jsonb_array_elements(coalesce(prior, '[]'::jsonb)) x)
                        else season_months end,
        parking_lat   = case when c.field = 'parking_pin' then (prior ->> 'lat')::double precision else parking_lat end,
        parking_lng   = case when c.field = 'parking_pin' then (prior ->> 'lng')::double precision else parking_lng end,
        parking_name  = case when c.field = 'parking_pin' then prior ->> 'name' else parking_name end
      where id = c.area_id;
    end if;
  else
    if c.field = 'grade' then
      if left_approved then
        perform apply_agreed_grade(c.route_id);
        -- The grade left standing may be one its scale REFUSED (V3 on a sport route): then nothing was
        -- written and the column still holds the grade being taken back. Put the original back.
        if c.prior_column is not null
           and (select btrim(r.grade) from routes r where r.id = c.route_id) is not distinct from btrim(coalesce(c.applied_value, c.value) #>> '{}')
           and (select btrim(coalesce(x.applied_value, x.value) #>> '{}') from contributions x
                 where x.route_id = c.route_id and x.kind = 'field' and x.field = 'grade' and x.status = 'approved'
                 order by x.reviewed_at desc nulls last, x.created_at desc limit 1)
               is distinct from (select btrim(r.grade) from routes r where r.id = c.route_id) then
          prior := c.prior_column -> 'v';
          if jsonb_typeof(prior) = 'string' then
            select * into conv from picker_grade_num(prior #>> '{}');
            update routes set grade = prior #>> '{}',
                   grade_system = coalesce(conv.sys, grade_system), grade_num = coalesce(conv.num, grade_num)
             where id = c.route_id;
          else
            update routes set grade = null, grade_num = null where id = c.route_id;
          end if;
        end if;
      else
        -- The column's own earlier value when this approval recorded one (0642), else the page's (0530).
        prior := case when c.prior_column is not null then c.prior_column -> 'v' else c.prior_value -> 'v' end;
        if jsonb_typeof(prior) = 'string' then
          select * into conv from picker_grade_num(prior #>> '{}');
          update routes set grade = prior #>> '{}',
                 grade_system = coalesce(conv.sys, grade_system), grade_num = coalesce(conv.num, grade_num)
           where id = c.route_id;
        elsif c.prior_column is not null and (prior is null or jsonb_typeof(prior) = 'null') then
          -- the route had NO grade before this approval: taking it back leaves none
          update routes set grade = null, grade_num = null where id = c.route_id;
        end if;
      end if;
    end if;
    -- 0642: a field written to its routes column follows the approvals too. With an approved edit left, that
    -- edit is written; with none, the column goes back to what it held before -- only while it still holds
    -- what this approval wrote, so a later write by someone else is not undone. An approval made before 0642
    -- (no prior_column) never wrote the column, so there is nothing to put back.
    col := _route_field_column(c.field);
    if col is not null then
      if left_approved then
        -- The column takes the LATEST standing approval it ACCEPTS. The latest of all may be one the
        -- column refused (a CHECK): at its approval the column kept the approval before it, so it does
        -- here too. Only when the column accepts none of them does it go back to its original, and only
        -- while it still holds the value being taken back.
        wrote := false;
        for rr in select coalesce(y.applied_value, y.value) as raw from contributions y
                  where y.route_id = c.route_id and y.kind = 'field' and y.field = c.field and y.status = 'approved'
                  order by y.reviewed_at desc nulls last, y.created_at desc loop
          v := _route_field_to_column(c.field, rr.raw);
          continue when v is null;
          perform _write_route_column(c.route_id, col, v);
          if _route_column_value(c.route_id, col) is not distinct from v then wrote := true; exit; end if;
        end loop;
        if not wrote and c.prior_column is not null
           and _route_column_value(c.route_id, col) is not distinct from _route_field_to_column(c.field, coalesce(c.applied_value, c.value)) then
          perform _write_route_column(c.route_id, col, coalesce(c.prior_column -> 'v', 'null'::jsonb));
        end if;
      elsif c.prior_column is not null
            and _route_column_value(c.route_id, col) is not distinct from _route_field_to_column(c.field, coalesce(c.applied_value, c.value)) then
        perform _write_route_column(c.route_id, col, coalesce(c.prior_column -> 'v', 'null'::jsonb));
      end if;
    end if;
    -- The page overlays the latest approved edit, else the column. Drop the lock the approval set when no
    -- approved edit of this field is left.
    if not left_approved then
      delete from route_field_confidence
       where route_id = c.route_id and field = c.field and reason = 'Approved by ClimbMatch';
    end if;
    -- The research ledger follows, LAST: it has to see the column as this function left it (a trigger on
    -- the status change ran before the column was put back, and guessed). The function is 0643's; called
    -- by name so this file stands without it.
    if to_regprocedure('public._ledger_after_withdrawal(uuid)') is not null then
      execute 'select public._ledger_after_withdrawal($1)' using c.id;
    end if;
  end if;

  insert into moderation_actions (actor, action, target_kind, target_id, target_owner, note)
  values (uid, 'withdraw_approval', 'contribution', c.id::text, _contributor_uuid(c.contributor),
          coalesce(c.route_id, c.area_id, '') || '/' || c.field || ': ' || v_reason);

  place  := case when is_area then coalesce((select name from areas where id = c.area_id), 'an area')
                 else coalesce((select name from routes where id = c.route_id), 'a route') end;
  flabel := case when is_area then area_field_label(c.field)
                 else coalesce((select label from contribution_fields where form_key = c.field), c.field) end;
  perform _notify(_contributor_uuid(c.contributor), 'contribution_withdrawn', 'An edit of yours was taken back',
    'Your edit to ' || flabel || ' on ' || place || ' was taken off the page after another look. This is not a strike. Reason: ' || v_reason,
    case when is_area then jsonb_build_object('area', c.area_id, 'field', c.field, 'contribution', c.id)
         else jsonb_build_object('route', c.route_id, 'field', c.field, 'contribution', c.id) end);
end;
$function$;

-- withdraw_my_field_edit(p_id uuid) · may call: authenticated, service_role
CREATE OR REPLACE FUNCTION public.withdraw_my_field_edit(p_id uuid)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare me uuid := auth.uid(); n integer;
begin
  if me is null then
    raise exception 'Sign in to take back an edit.' using errcode = '42501';
  end if;
  delete from public.contributions c
   where c.id = p_id and c.kind = 'field' and c.status = 'pending' and c.contributor = me::text;
  get diagnostics n = row_count;
  if n = 0 then
    raise exception 'That edit is no longer waiting, so it cannot be taken back.' using errcode = 'P0001';
  end if;
  return true;
end;
$function$;

-- withdraw_trip_report(p_crew uuid, p_about uuid) · may call: authenticated, service_role
CREATE OR REPLACE FUNCTION public.withdraw_trip_report(p_crew uuid, p_about uuid)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare me uuid := auth.uid(); d date;
begin
  if me is null then raise exception 'sign in first' using errcode = '42501'; end if;
  d := public.crew_trip_day(p_crew);
  if d is null or public.crew_trip_local_today(p_crew) > d + 14 then raise exception 'trip reports close 14 days after the trip' using errcode = '22023'; end if;
  delete from public.crew_trip_reports where trip_crew = p_crew and trip_date = d and reporter_id = me and about_id is not distinct from p_about;
  return found;
end $function$;

-- yds_max_num(t text) · may call: anon, authenticated, public, service_role
CREATE OR REPLACE FUNCTION public.yds_max_num(t text)
 RETURNS numeric
 LANGUAGE sql
 IMMUTABLE PARALLEL SAFE
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select greatest(
    (select max(n + coalesce(
              case l when 'a' then 0.25 when 'b' then 0.5 when 'c' then 0.75 when 'd' then 0.9 end,
              case when n >= 10 then case l when '-' then 0.25 when '' then 0.5 when '+' then 0.75 end end,
              0))
       from (select m[1]::numeric as n, coalesce(m[2], '') as l
               from regexp_matches(t, '5\.(\d+)([a-d]|\+|-(?!\s*\d))?', 'g') as m) a),
    (select max(case when m[2]::numeric > m[1]::numeric and m[2]::numeric - m[1]::numeric <= 2 then m[2]::numeric + coalesce(
              case m[3] when 'a' then 0.25 when 'b' then 0.5 when 'c' then 0.75 when 'd' then 0.9 end, 0) end)
       from regexp_matches(t, '5\.(\d+)[a-d]?[+-]?\s*/\s*(\d{1,2})([a-d]?)(?![\d.\w])', 'g') as m))
$function$;
