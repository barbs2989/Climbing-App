-- 0566 — Messages: search what was WRITTEN, across your whole history, not only names.
--
-- Messages' search box said "Search messages…" and matched only a climber's name or a crew's climb. A chat's history
-- loads a page at a time, so searching the messages already on the phone would have missed older ones with no sign
-- it had (owner grill session 2026-12-02: search names AND words, across all history, through a database function
-- that reads only your chats).
--
-- search_my_messages(q, max_rows) is SECURITY INVOKER: it runs as the caller, so the tables' own RLS decides what it
-- can see -- your direct messages (sender or recipient), crews you are confirmed on or created, and moderation's
-- hold/removal (0263) -- exactly what the chat screens can read. On top of that it leaves out what you DELETED from
-- a conversation: everything at or before conversation_state.cleared_before (0422), as the chat history reads do.
-- Blocked climbers are filtered by the app, as their chats are (it hides, never deletes).
--
-- A term of fewer than 2 characters returns nothing. The pattern is matched literally (%, _ and \ are escaped),
-- case-insensitively. Trigram indexes on both bodies keep the ILIKE off a full scan.

create index if not exists messages_body_trgm on public.messages using gin (body gin_trgm_ops);
create index if not exists crews_messages_body_trgm on public.crews_messages using gin (body gin_trgm_ops);

create or replace function public.search_my_messages(q text, max_rows integer default 40)
returns table (kind text, message_id uuid, target_id uuid, sender_id uuid, body text, created_at timestamptz)
language sql stable security invoker set search_path = public, pg_temp as $$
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
$$;

revoke all on function public.search_my_messages(text, integer) from public, anon;
grant execute on function public.search_my_messages(text, integer) to authenticated;
