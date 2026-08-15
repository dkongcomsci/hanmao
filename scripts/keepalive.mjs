// Keep-alive: ยิง request เบา ๆ เข้า Supabase เพื่อกัน free tier ไม่ให้ auto-pause (pause หลังไม่ใช้ 7 วัน)
// รัน: node --env-file=.env scripts/keepalive.mjs
// ปกติใช้ผ่าน .github/workflows/supabase-keepalive.yml (cron ทุก 3 วัน) — ไฟล์นี้ไว้รันมือ/ดีบัก
import { createClient } from '@supabase/supabase-js';

const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const key = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

if (!url || !key) {
  console.error('✗ ไม่พบ env — รันด้วย: node --env-file=.env scripts/keepalive.mjs');
  process.exit(1);
}

// select เบาสุดจากตาราง groups (มีเสมอ); RLS คืน 0 แถวก็ผ่าน — ขอแค่ไม่ error
const sb = createClient(url, key, { auth: { persistSession: false } });
const { error } = await sb.from('groups').select('id').limit(1);

if (error && error.code === '42P01') {
  console.error('✗ ตาราง groups ยังไม่มี — รัน schema.sql ก่อน', error.message);
  process.exit(1);
}
if (error) {
  console.error('✗ ยิงไม่สำเร็จ — โปรเจกต์อาจ pause อยู่ (ต้อง Restore ใน dashboard ก่อน)', error.message);
  process.exit(1);
}

console.log('✓ Supabase ตอบสนอง — โปรเจกต์ยัง active');
