// ลบกลุ่มที่ค้าง (stale) ใน Supabase — กลุ่มที่ไม่มีกิจกรรมใหม่เกิน N วัน (default 7) จะถูกลบถาวร
// เรียก RPC public.cleanup_stale_groups (จาก infra/supabase/patch-006-cleanup-stale.sql)
// รัน: node --env-file=.env scripts/cleanup-stale.mjs [days]
// ปกติใช้ผ่าน .github/workflows/supabase-cleanup.yml (cron รายวัน) — ไฟล์นี้ไว้รันมือ/ดีบัก
//
// ⚠️ ต้องมี service role key ใน env (SUPABASE_SERVICE_ROLE_KEY) — anon key เรียกไม่ได้ (ถูก revoke)
import { createClient } from '@supabase/supabase-js';

const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
const days = Number(process.argv[2] ?? 7);

if (!url || !key) {
  console.error('✗ ไม่พบ env — ต้องมี EXPO_PUBLIC_SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY');
  console.error('  รันด้วย: node --env-file=.env scripts/cleanup-stale.mjs [days]');
  process.exit(1);
}
if (!Number.isFinite(days) || days < 0) {
  console.error(`✗ days ไม่ถูกต้อง: ${process.argv[2]}`);
  process.exit(1);
}

const sb = createClient(url, key, { auth: { persistSession: false } });
const { data, error } = await sb.rpc('cleanup_stale_groups', { p_days: days });

if (error && error.code === '42883') {
  console.error('✗ ยังไม่มีฟังก์ชัน cleanup_stale_groups — รัน patch-006 ใน SQL Editor ก่อน', error.message);
  process.exit(1);
}
if (error) {
  console.error('✗ เรียก RPC ไม่สำเร็จ — โปรเจกต์อาจ pause หรือ key ผิด (ต้องเป็น service role)', error.message);
  process.exit(1);
}

console.log(`✓ cleanup สำเร็จ — ลบกลุ่มที่ค้าง (เกิน ${days} วัน) ไป ${data ?? 0} กลุ่ม`);
