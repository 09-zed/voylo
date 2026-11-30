-- Step 8: edit a trip, leave it, delete it.

-- Trip details change only through update_trip, so the invite code, the
-- creator and the chosen lodging can't be rewritten from the app.
revoke update on public.trips from authenticated;

create function public.update_trip(
  target_trip uuid,
  new_name text,
  new_cover text,
  new_period text,
  new_start date,
  new_end date
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_trip_organizer(target_trip) then
    raise exception 'not_an_organizer';
  end if;
  if new_end is not null and (new_start is null or new_end < new_start) then
    raise exception 'invalid_range';
  end if;

  update public.trips
  set name = btrim(new_name),
      cover = new_cover,
      start_date = new_start,
      end_date = new_end,
      period_label = case when new_start is null then nullif(btrim(new_period), '') end,
      status = case
        when status in ('en_cours', 'termine') then status
        when new_start is not null and new_end is not null then 'dates_fixees'
        else 'discussion'
      end
  where id = target_trip;
end;
$$;

-- Leaving: the last member takes the trip with them; a lone organizer hands
-- the role to the member who joined first. The leaver's swipes stop counting.
create function public.leave_trip(target_trip uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  my_role text;
  others integer;
  other_organizers integer;
begin
  select role into my_role
  from public.trip_members
  where trip_id = target_trip and user_id = me;
  if my_role is null then
    raise exception 'not_a_member';
  end if;

  select count(*), count(*) filter (where role = 'organisateur')
  into others, other_organizers
  from public.trip_members
  where trip_id = target_trip and user_id <> me;

  if others = 0 then
    delete from public.trips where id = target_trip;
    return;
  end if;

  if my_role = 'organisateur' and other_organizers = 0 then
    update public.trip_members
    set role = 'organisateur'
    where trip_id = target_trip
      and user_id = (
        select user_id from public.trip_members
        where trip_id = target_trip and user_id <> me
        order by joined_at
        limit 1
      );
  end if;

  delete from public.listing_swipes s
  using public.listings l
  where s.listing_id = l.id and l.trip_id = target_trip and s.user_id = me;

  delete from public.trip_members where trip_id = target_trip and user_id = me;
end;
$$;

-- Leaving goes through leave_trip; the direct delete is kept for organizers
-- removing someone else (step 12).
drop policy "Leave a trip, or organizers remove someone" on public.trip_members;
create policy "Organizers remove someone else"
on public.trip_members for delete
to authenticated
using (public.is_trip_organizer(trip_id) and user_id <> (select auth.uid()));

revoke execute on function public.update_trip(uuid, text, text, text, date, date) from public, anon;
revoke execute on function public.leave_trip(uuid) from public, anon;
grant execute on function public.update_trip(uuid, text, text, text, date, date) to authenticated;
grant execute on function public.leave_trip(uuid) to authenticated;
