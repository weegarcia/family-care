alter table public.family_profiles add column if not exists theme_color text not null default '#F6DCE5';
alter table public.family_profiles drop constraint if exists family_profiles_theme_color_check;
alter table public.family_profiles add constraint family_profiles_theme_color_check check (theme_color in ('#F6DCE5','#F8E1C8','#F7E9A8','#DDECCF','#CDEBE2','#D8EAF7','#D8DDF6','#E8D8F2','#F4D8D9','#E6E0D5'));
alter table public.household_chores drop constraint if exists household_chores_status_check;
alter table public.household_chores add constraint household_chores_status_check check (status in ('pending','in_progress','done','not_done'));
