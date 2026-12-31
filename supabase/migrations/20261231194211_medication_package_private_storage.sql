insert into storage.buckets (id,name,public,file_size_limit,allowed_mime_types)
values ('medication-packages','medication-packages',false,5242880,array['image/jpeg','image/png','image/webp','image/heic'])
on conflict (id) do update set public=false,file_size_limit=5242880,allowed_mime_types=excluded.allowed_mime_types;

drop policy if exists "family can view authorized medication package photos" on storage.objects;
create policy "family can view authorized medication package photos"
on storage.objects for select to authenticated
using (
  bucket_id='medication-packages'
  and exists (
    select 1 from public.family_profiles p
    where p.household_id=(storage.foldername(name))[1]::uuid
      and p.id=(storage.foldername(name))[2]::uuid
      and private.can_view_family_profile(p.id)
  )
);

drop policy if exists "family managers can upload medication package photos" on storage.objects;
create policy "family managers can upload medication package photos"
on storage.objects for insert to authenticated
with check (
  bucket_id='medication-packages'
  and exists (
    select 1 from public.family_profiles p
    where p.household_id=(storage.foldername(name))[1]::uuid
      and p.id=(storage.foldername(name))[2]::uuid
      and private.can_manage_family_profile(p.id)
  )
);

drop policy if exists "family managers can update medication package photos" on storage.objects;
create policy "family managers can update medication package photos"
on storage.objects for update to authenticated
using (
  bucket_id='medication-packages'
  and exists (
    select 1 from public.family_profiles p
    where p.household_id=(storage.foldername(name))[1]::uuid
      and p.id=(storage.foldername(name))[2]::uuid
      and private.can_manage_family_profile(p.id)
  )
)
with check (
  bucket_id='medication-packages'
  and exists (
    select 1 from public.family_profiles p
    where p.household_id=(storage.foldername(name))[1]::uuid
      and p.id=(storage.foldername(name))[2]::uuid
      and private.can_manage_family_profile(p.id)
  )
);

drop policy if exists "family managers can delete medication package photos" on storage.objects;
create policy "family managers can delete medication package photos"
on storage.objects for delete to authenticated
using (
  bucket_id='medication-packages'
  and exists (
    select 1 from public.family_profiles p
    where p.household_id=(storage.foldername(name))[1]::uuid
      and p.id=(storage.foldername(name))[2]::uuid
      and private.can_manage_family_profile(p.id)
  )
);