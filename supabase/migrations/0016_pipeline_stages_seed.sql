-- Ensure complete production & packing pipeline stages exist for every organization
-- Idempotent: matches existing stages by name (case-insensitive), inserts missing ones, and normalizes positions.

do $$
declare
  v_org record;
  v_stages jsonb := '[
    {"name": "Нове", "slug": "new", "color": "#3b82f6", "is_final": false},
    {"name": "Підтверджено", "slug": "confirmed", "color": "#f59e0b", "is_final": false},
    {"name": "В роботі", "slug": "in_work", "color": "#eab308", "is_final": false},
    {"name": "На пакуванні", "slug": "packing_queue", "color": "#a855f7", "is_final": false},
    {"name": "Упаковано", "slug": "packed", "color": "#6366f1", "is_final": false},
    {"name": "Відправлено НП", "slug": "shipped", "color": "#06b6d4", "is_final": false},
    {"name": "Отримано", "slug": "delivered", "color": "#10b981", "is_final": true},
    {"name": "Скасовано", "slug": "cancelled", "color": "#ef4444", "is_final": true}
  ]'::jsonb;
  v_stage jsonb;
  v_idx integer;
  v_existing_id uuid;
begin
  for v_org in select id from public.organizations
  loop
    v_idx := 0;
    for v_stage in select * from jsonb_array_elements(v_stages)
    loop
      select id into v_existing_id
      from public.order_statuses
      where org_id = v_org.id
        and lower(trim(name)) = lower(trim(v_stage->>'name'))
      limit 1;

      if v_existing_id is not null then
        update public.order_statuses
        set position = v_idx
        where id = v_existing_id;
      else
        insert into public.order_statuses (org_id, name, slug, color, position, is_final)
        values (
          v_org.id,
          v_stage->>'name',
          (v_stage->>'slug') || '_' || substr(md5(v_org.id::text || v_idx::text), 1, 6),
          v_stage->>'color',
          v_idx,
          (v_stage->>'is_final')::boolean
        )
        on conflict (org_id, slug) do nothing;
      end if;

      v_idx := v_idx + 1;
    end loop;
  end loop;
end $$;

notify pgrst, 'reload schema';
