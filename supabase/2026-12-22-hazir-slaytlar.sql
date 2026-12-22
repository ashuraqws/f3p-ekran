-- Saat, F3P videosu ve afiş de panelden silinip yeniden eklenebilsin. Satırlara dokunmaz; yetki yine yalnız panelde.
alter policy slides_delete on public.slides using (public.is_panel());
alter policy slides_insert on public.slides with check (public.is_panel());
