-- patch-006: ลบกลุ่มที่ค้าง (stale) อัตโนมัติ
-- กลุ่มที่ "ไม่มีกิจกรรมใหม่" เกิน N วัน (default 7) จะถูกลบทิ้ง
--
-- นิยาม "กิจกรรมล่าสุด" = created_at ที่ใหม่สุดในกลุ่มนั้น (group เอง + members + bills + bill_items)
--   หมายเหตุ: การติ๊ก settlements ไม่นับเป็นกิจกรรม (ไม่แตะ created_at) — ยอมรับได้โดยเจตนา
-- ลบแถวเดียวใน groups → members/bills/bill_items/group_participants หายตามด้วย ON DELETE CASCADE
--
-- ฟังก์ชันนี้ "ลบถาวร" — เรียกได้เฉพาะ service_role (bypass RLS) เท่านั้น
-- ปกติถูกเรียกจาก .github/workflows/supabase-cleanup.yml (cron) หรือ scripts/cleanup-stale.mjs
-- รันไฟล์นี้ครั้งเดียวใน Supabase SQL Editor

create or replace function public.cleanup_stale_groups(p_days int default 7)
returns int
language plpgsql
security definer
set search_path = public
as $$
declare
  v_cutoff timestamptz := now() - make_interval(days => greatest(p_days, 0));
  v_ids uuid[];
begin
  -- เลือกกลุ่มที่ "กิจกรรมล่าสุด" เก่ากว่า cutoff
  select array_agg(g.id) into v_ids
  from public.groups g
  where greatest(
    g.created_at,
    coalesce((select max(m.created_at)  from public.members    m  where m.group_id  = g.id), g.created_at),
    coalesce((select max(b.created_at)  from public.bills      b  where b.group_id  = g.id), g.created_at),
    coalesce((select max(bi.created_at) from public.bill_items bi where bi.group_id = g.id), g.created_at)
  ) < v_cutoff;

  if v_ids is null then
    return 0;
  end if;

  delete from public.groups where id = any(v_ids);   -- cascade ลบ child rows ทั้งหมด
  return array_length(v_ids, 1);
end;
$$;

-- เรียกได้เฉพาะ service_role — กันไม่ให้ client (anon/authenticated) ลบกลุ่มของคนอื่น
revoke execute on function public.cleanup_stale_groups(int) from public, anon, authenticated;
grant  execute on function public.cleanup_stale_groups(int) to service_role;
