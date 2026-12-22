-- Yenileme: 6 yeni şablon, tarihli yayın, son dakika bandı. Var olan satırlara dokunmaz.
alter table public.slides drop constraint slides_template_check;
alter table public.slides add constraint slides_template_check check (template = any (array[
  'kutu','bant','tamekran','yanyana','duyuru',
  'etkinlik','gerisayim','sayi','kutlama','program','galeri']));

alter table public.slides
  add column data jsonb not null default '{}'::jsonb,
  add column starts_at timestamptz,
  add column ends_at timestamptz,
  add constraint slides_data_check check (jsonb_typeof(data) = 'object' and pg_column_size(data) <= 8192),
  add constraint slides_dates_check check (ends_at > starts_at);

create table public.announcement (
  id smallint primary key default 1 check (id = 1),
  text text not null default '' check (char_length(text) <= 240),
  active boolean not null default false,
  ends_at timestamptz,
  updated_at timestamptz not null default now(),
  check (not active or char_length(btrim(text)) > 0)
);
alter table public.announcement enable row level security;
revoke all on public.announcement from anon, authenticated;
grant select on public.announcement to anon, authenticated;
grant update (text, active, ends_at, updated_at) on public.announcement to authenticated;
create policy announcement_read on public.announcement for select to anon, authenticated
  using ((active and (ends_at is null or ends_at > now())) or public.is_panel());
create policy announcement_update on public.announcement for update to authenticated
  using (public.is_panel()) with check (public.is_panel());
insert into public.announcement (id) values (1);

-- Panelin kullanılmayan medyayı gerçekten silebilmesi için: silme, okuma izni de ister.
create policy media_select on storage.objects for select to authenticated
  using (bucket_id = 'media' and public.is_panel());
