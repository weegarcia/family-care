-- Family Care: private member contact, birth, blood type and allergy details.
create table if not exists public.family_profile_details (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  profile_id uuid not null,
  phone text,
  birth_date date,
  blood_type text check (blood_type is null or blood_type in ('A+','A-','B+','B-','AB+','AB-','O+','O-','unknown')),
  drug_allergies text,
  food_allergies text,
  allergy_reactions text,
  emergency_notes text,
  created_by uuid not null references auth.users(id),
  updated_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint family_profile_details_profile_unique unique(profile_id),
  constraint family_profile_details_scope_fk foreign key (household_id, profile_id)
    references public.family_profiles(household_id, id) on delete cascade,
  constraint family_profile_details_phone_length check (phone is null or char_length(phone) <= 40),
  constraint family_profile_details_drug_allergies_length check (drug_allergies is null or char_length(drug_allergies) <= 4000),
  constraint family_profile_details_food_allergies_length check (food_allergies is null or char_length(food_allergies) <= 4000),
  constraint family_profile_details_reactions_length check (allergy_reactions is null or char_length(allergy_reactions) <= 4000),
  constraint family_profile_details_emergency_length check (emergency_notes is null or char_length(emergency_notes) <= 4000)
);

alter table public.family_profile_details enable row level security;
grant select, insert, update on public.family_profile_details to authenticated;

create policy "authorized members can view family profile details"
on public.family_profile_details for select to authenticated
using (
  private.can_view_family_profile(profile_id)
  or private.can_manage_family_profile(profile_id)
  or exists (
    select 1 from public.family_profiles fp
    where fp.id = family_profile_details.profile_id
      and fp.auth_user_id = (select auth.uid())
  )
  or created_by = (select auth.uid())
);

create policy "profile creators and managers can add family profile details"
on public.family_profile_details for insert to authenticated
with check (
  created_by = (select auth.uid())
  and (
    private.can_manage_family_profile(profile_id)
    or exists (
      select 1 from public.family_profiles fp
      where fp.id = family_profile_details.profile_id
        and (fp.created_by = (select auth.uid()) or fp.auth_user_id = (select auth.uid()))
    )
  )
);

create policy "record creators and profile managers can update family profile details"
on public.family_profile_details for update to authenticated
using (
  created_by = (select auth.uid())
  or private.can_manage_family_profile(profile_id)
  or exists (
    select 1 from public.family_profiles fp
    where fp.id = family_profile_details.profile_id
      and fp.auth_user_id = (select auth.uid())
  )
)
with check (
  created_by = (select auth.uid())
  or private.can_manage_family_profile(profile_id)
  or exists (
    select 1 from public.family_profiles fp
    where fp.id = family_profile_details.profile_id
      and fp.auth_user_id = (select auth.uid())
  )
);
