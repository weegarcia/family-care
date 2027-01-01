create or replace function public.update_own_family_profile_style(
  p_avatar_key text,
  p_theme_color text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
begin
  if v_user_id is null
     or coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) then
    raise exception 'ต้องเข้าสู่ระบบด้วยบัญชีส่วนตัวก่อน';
  end if;

  if p_avatar_key not in (
    'heart','flower','sun','star','cat','dog','person','moon','leaf','home','paw','cloud'
  ) then
    raise exception 'ไอคอนที่เลือกไม่ถูกต้อง';
  end if;

  if p_theme_color not in (
    '#F6DCE5','#F8E1C8','#F7E9A8','#DDECCF','#CDEBE2',
    '#D8EAF7','#D8DDF6','#E8D8F2','#F4D8D9','#E6E0D5'
  ) then
    raise exception 'สีประจำตัวที่เลือกไม่ถูกต้อง';
  end if;

  update public.family_profiles fp
     set avatar_key = p_avatar_key,
         theme_color = p_theme_color
   where fp.auth_user_id = v_user_id
     and exists (
       select 1
         from public.household_members hm
        where hm.user_id = v_user_id
          and hm.household_id = fp.household_id
     );

  if not found then
    raise exception 'ไม่พบประวัติที่เชื่อมกับบัญชีนี้';
  end if;
end;
$$;

revoke all on function public.update_own_family_profile_style(text,text) from public, anon;
grant execute on function public.update_own_family_profile_style(text,text) to authenticated;
