# หารเมา (hanmao)

แอปหารค่าอาหาร/เครื่องดื่ม รองรับ iOS, Android และ Web จาก codebase เดียว (Expo + React Native + TypeScript)

🔗 **ใช้งานได้เลยบนเว็บ:** https://velvety-blancmange-38d0b7.netlify.app/

## ฟีเจอร์

- **สมาชิก** — เพิ่มคน กำหนดว่ากิน *อาหาร / เครื่องดื่ม / ทั้งสอง* บันทึกเวลามา–กลับ ใส่พร้อมเพย์
- **หลายบิล** — แต่ละบิลมีหมวด (อาหาร/เครื่องดื่ม/รวม) และเมนูของตัวเอง; รองรับ **บิลเลี้ยง** (คนจ่ายรับเต็ม)
- **คนจ่ายต่อบิล** — แต่ละบิลระบุคนออกเงินได้คนละคน
- **ใครร่วมบิล** — เลือกได้ว่าใครอยู่ในบิลไหน เผื่อคนมาทีหลัง/กลับก่อน
- **วิธีหาร**
  - `หารเท่ากัน` — เฉลี่ยทุกคนในบิล
  - `หารตามที่กิน` — เลือกผู้ร่วมเมนูเป็นรายเมนู
  - `หารตามเวลา` — เฉลี่ยตามสัดส่วนเวลาที่อยู่จริง (ใช้เวลามา–กลับ) — **ปิดจาก UI ชั่วคราว** (สูตรยังอยู่ครบ บิลเก่ายังคำนวณได้)
- **Service charge / VAT / ส่วนลด** — เฉลี่ยตามสัดส่วนอัตโนมัติ
- **สรุปหารเงิน** — ยอดต่อคน + คำนวณ "ใครโอนให้ใคร" ให้จำนวนโอนน้อยที่สุด (settle-up)
  ระหว่างที่ยังมีบิล "หารตามเวลา" และยังมีคนไม่กลับ ยอดยังขยับตามเวลา → แอปจัดคู่โอนแบบ **ทุกคนโอนกับคนกลางคนเดียว**
  เพื่อให้คู่โอนกับการติ๊กไม่เปลี่ยนเอง (เพิ่มรายการโอนได้บางกลุ่ม — ดู [ADR 0006](docs/adr/0006-stable-settle-topology.md))
- **checklist โอนแล้ว** — ติ๊กว่าโอน/รับเงินแล้ว จ่ายครบทั้งกลุ่ม → เคลียร์/ปิดกลุ่มได้
  หมายเหตุ: พอคนสุดท้ายกดว่า "กลับแล้ว" ยอดจะนิ่งเป็นตัวเลขปิดจริง → **ต้องติ๊กใหม่อีกรอบก่อนปิดกลุ่ม** (กันแอปอ้างว่าเงินโอนแล้วบนยอดที่ยังไม่นิ่ง)
- **สรุปของฉัน** — แท็บ "ฉัน" โชว์เฉพาะที่ฉันต้องโอน/ต้องได้รับ + คัดลอกพร้อมเพย์
- **แชร์รูปสรุป** — export การ์ดสรุปเป็นรูป (web: ดาวน์โหลด, มือถือ: share sheet)
- **กลุ่มหลายคน real-time** — สร้าง/เข้าร่วมกลุ่มผ่าน invite link หรือ QR แล้วทุกคนแก้พร้อมกันได้ (Supabase; ต้องตั้ง env)
- **เช็กพื้นที่ร้าน** — ตั้งพิกัดร้าน แล้วเช็กว่ายังอยู่ในรัศมีไหม (iOS/Android)
- **ธีมสว่าง/มืด** — ปุ่มสลับบน header ทุกหน้า (default มืด); จำค่าไว้ข้ามการเปิดแอป เป็นความชอบของเครื่อง (ไม่ผูกกับกลุ่ม)

## รันโปรเจกต์

```bash
npm run web       # เปิดบนเบราว์เซอร์
npm run ios       # เปิดบน iOS simulator
npm run android   # เปิดบน Android emulator
```

ไม่ต้องตั้งอะไรเพิ่ม — แอปทำงานแบบ **local คนเดียว** ได้ทันที (ข้อมูลเก็บในเครื่อง)

### กลุ่มหลายคน real-time (group mode, ไม่บังคับ)

ทำตามลำดับนี้ ข้ามขั้นไหนไม่ได้:

1. **สร้าง project** ที่ https://supabase.com
2. **รัน SQL ใน SQL Editor** (Project → SQL Editor → New query → paste → Run)
   - project **ใหม่**: รัน [`infra/supabase/schema.sql`](infra/supabase/schema.sql) ไฟล์เดียว (เป็นภาพรวมล่าสุดแล้ว)
   - project **ที่ตั้งไว้ก่อนหน้านี้**: รัน `patch-NNN-*.sql` **ตามลำดับเลข** ที่ยังไม่ได้รัน
     (`patch-001-fix-rls` → `patch-002-treat-promptpay` → `patch-003-settlements` → `patch-004-security-realtime` → `patch-005-stable-order` → `patch-006-cleanup-stale`)
     ทุกไฟล์ idempotent รันซ้ำได้ · **`patch-004` สำคัญ**: อุดช่องโหว่ที่สมาชิกคนไหนก็ลบกลุ่มทั้งกลุ่มได้ และที่ใครรู้ id กลุ่มก็เข้ากลุ่มได้โดยไม่ต้องมีโค้ดเชิญ
     · **`patch-005`**: คอลัมน์เวลาที่ใช้เรียง + index ให้ตรงกับ `order by` ที่แอปใช้ — **ไม่รันก็ยังใช้งานได้**
     (แอปเรียงซ้ำฝั่ง client ให้อยู่แล้ว) แต่จะไม่มี index รองรับการเรียง
     · **`patch-006`** (ล่าสุด): RPC `cleanup_stale_groups` ลบกลุ่มค้างอัตโนมัติ (ดูหัวข้อ "ลบกลุ่มค้างอัตโนมัติ" ด้านล่าง) — ไม่รันก็ยังใช้งานได้ แค่ไม่มีตัวลบข้อมูลค้าง
   > ⚠️ **ยังไม่มีไฟล์ SQL ไหนถูกรันกับ Postgres จริงเลย** — ควรลองกับ project ทดสอบ / Supabase branch
   > ก่อนรันกับกลุ่มที่มีข้อมูลจริง
3. **เปิด Anonymous sign-in**: Authentication → Providers → **Anonymous** → เปิด
   (แอปใช้ `signInAnonymously()` ถ้าไม่เปิด จะสร้าง/เข้ากลุ่มไม่ได้เลย)
4. **ใส่ env**: คัดลอก `config/.env.example` เป็น `.env` ที่ root แล้วกรอก
   `EXPO_PUBLIC_SUPABASE_URL` + `EXPO_PUBLIC_SUPABASE_ANON_KEY` (Project Settings → API)
   ห้าม commit `.env`
5. **ตรวจว่าใช้ได้จริง** (ไม่บังคับ แต่เร็วกว่าไปเดาในแอป):
   ```bash
   node --env-file=.env scripts/smoke-supabase.mjs
   ```
   เช็กครบ: schema, anonymous auth, สร้างกลุ่ม, `join_group` RPC, และ RLS ไม่รั่วให้คนนอกกลุ่มเห็นข้อมูล

ถ้าไม่ตั้ง env แอปจะบังคับ local mode และซ่อนหน้ากลุ่มให้อัตโนมัติ (ไม่ error)

> รายละเอียดสิ่งที่ SQL แต่ละไฟล์ทำ: [infra/supabase/README.md](infra/supabase/README.md)

### กัน Supabase free tier ไม่ให้ pause

Supabase free tier จะ **auto-pause โปรเจกต์เมื่อไม่มี request เข้ามาเกิน 7 วัน** (ข้อมูลไม่หาย แต่ group mode จะใช้ไม่ได้จนกว่าจะกู้กลับ)

- **โดน pause ไปแล้ว** → Supabase dashboard → เลือกโปรเจกต์ → **Restore project** รอให้ active
- **กันไม่ให้ pause อีก** → มี GitHub Actions [`.github/workflows/supabase-keepalive.yml`](.github/workflows/supabase-keepalive.yml)
  ยิง request เบา ๆ เข้าโปรเจกต์ทุก 3 วัน (cron) ให้ตัวนับ inactivity ไม่ครบ 7 วัน
  ต้องตั้ง **repo secrets** 2 ตัวก่อน (GitHub → Settings → Secrets and variables → Actions):
  `SUPABASE_URL` = ค่าเดียวกับ `EXPO_PUBLIC_SUPABASE_URL` และ `SUPABASE_ANON_KEY` = ค่าเดียวกับ `EXPO_PUBLIC_SUPABASE_ANON_KEY`
  ทดสอบได้จากหน้า Actions → เลือก workflow → **Run workflow** (job ต้องเขียว) หรือรันมือ: `node --env-file=.env scripts/keepalive.mjs`

  > keep-alive **ป้องกัน**การ pause เท่านั้น ปลุกโปรเจกต์ที่ pause อยู่แล้วไม่ได้ — ต้อง Restore ก่อน
  > GitHub จะ **ปิด scheduled workflow อัตโนมัติถ้า repo ไม่มี commit เกิน 60 วัน**; ถ้าจะทิ้ง repo ยาว ๆ ใช้ตัวยิงภายนอกแทน (cron-job.org / UptimeRobot — ฟรี ยิง URL เดียวกัน ไม่ผูกกับ commit)

### ลบกลุ่มค้างอัตโนมัติ (cleanup)

กลุ่มที่ผู้ใช้เลิกใช้กลางคันจะค้างในฐานข้อมูลตลอดไป (ลบเองได้เฉพาะตอน host กด "ปิดกลุ่ม")
`patch-006` เพิ่ม RPC `cleanup_stale_groups(p_days int default 7)` — **ลบถาวร** กลุ่มที่ไม่มีกิจกรรมใหม่
เกิน 7 วัน (นิยาม "กิจกรรมล่าสุด" = `created_at` ใหม่สุดของ group + members + bills + bill_items) →
cascade ลบสมาชิก/บิล/เมนู/participant ตามหมด · เรียกได้เฉพาะ `service_role` (anon ถูก revoke)

- **cron อัตโนมัติ**: GitHub Actions [`.github/workflows/supabase-cleanup.yml`](.github/workflows/supabase-cleanup.yml)
  เรียก RPC ทุกวัน (ตี 4 UTC) ต้องตั้ง **repo secrets** `SUPABASE_URL` + **`SUPABASE_SERVICE_ROLE_KEY`**
- **รันมือ/ทดสอบ**: หน้า Actions → **Run workflow** หรือ `node --env-file=.env scripts/cleanup-stale.mjs [days]`
  (`.env` ต้องมี `SUPABASE_SERVICE_ROLE_KEY`) · dry-run: `select cleanup_stale_groups(9999);` ใน SQL Editor (คืน 0 ไม่ลบอะไร)

> **`SUPABASE_SERVICE_ROLE_KEY` ใส่ค่าอะไร?** = **service_role key** (คนละตัวกับ anon key)
> หาได้ที่ Dashboard → Project Settings → **API** → **Project API keys** → บรรทัด **`service_role`** → **Reveal** → copy
> (เป็น JWT ขึ้นต้น `eyJ...` เหมือน anon แต่ payload เป็น `"role":"service_role"`)
>
> ⚠️ **คีย์นี้ bypass RLS ทั้งหมด** อ่าน/ลบข้อมูลทุกกลุ่มได้ — ใส่ได้แค่ **GitHub repo secret** กับ `.env` ที่เครื่องคุณ (gitignore แล้ว)
> **ห้ามใส่ในโค้ด client/แอป และห้ามตั้งชื่อขึ้นต้น `EXPO_PUBLIC_`** เด็ดขาด (จะรั่วเข้า bundle ที่ผู้ใช้โหลด) · เผลอ leak → กด rotate ที่หน้าเดิมทันที

### ขั้นตอนที่ต้องทำมือ (สรุปให้ครบที่เดียว)

| ต้องทำเมื่อ | ทำอะไร |
|---|---|
| จะใช้ group mode | สร้าง project → รัน SQL (`schema.sql` หรือ `patch-*.sql` ตามลำดับ ล่าสุดคือ `patch-006-cleanup-stale`) → เปิด Anonymous sign-in → กรอก env (ขั้น 1-4 ด้านบน; ขั้น 5 smoke test ไม่บังคับ) |
| อัปเดตโค้ดแล้วมี `patch-NNN` ใหม่ | ไปรัน patch ที่ยังไม่ได้รันใน SQL Editor (ไม่มีระบบ migration อัตโนมัติ) — **ลองบน staging/branch ก่อน: ยังไม่มีไฟล์ SQL ไหนถูกรันกับ Postgres จริง** |
| จะใช้ **แชร์รูปสรุปบนมือถือ** | rebuild dev client: `npx expo run:ios` / `npx expo run:android` — ใช้ native module (`react-native-view-shot` + `expo-sharing`) จึงไม่ทำงานใน Expo Go ที่ build ไว้ก่อน; **บนเว็บใช้ได้ทันที** |
| จะใช้ **เช็กพื้นที่ร้าน** | เปิดสิทธิ์ตำแหน่งเมื่อแอปถาม (iOS/Android เท่านั้น — เว็บไม่มีฟีเจอร์นี้) |
| ไม่อยากให้ Supabase **pause** | ตั้ง repo secrets `SUPABASE_URL` + `SUPABASE_ANON_KEY` ให้ workflow `supabase-keepalive` ยิง keep-alive ทุก 3 วัน (ดูหัวข้อ "กัน Supabase free tier ไม่ให้ pause") |
| อยากให้ **ลบกลุ่มค้างอัตโนมัติ** | รัน `patch-006` + ตั้ง repo secret `SUPABASE_SERVICE_ROLE_KEY` ให้ workflow `supabase-cleanup` ลบกลุ่มที่ไม่มีกิจกรรมเกิน 7 วัน (ดูหัวข้อ "ลบกลุ่มค้างอัตโนมัติ") |

## Deploy ขึ้น public ฟรี (Netlify)

> เว็บที่ deploy แล้ว (เปิด group mode + realtime ครบ): https://velvety-blancmange-38d0b7.netlify.app/

เว็บของหารเมาเป็น **static export** (`expo export --platform web` → โฟลเดอร์ `dist/`) จึง host ฟรีได้บน Netlify
Netlify **build + host ให้บน server ของเขาเอง** — ไม่ต้องเปิดเครื่องเราค้างไว้ ปิดเครื่องแล้วเว็บยังออนไลน์

โปรเจกต์มี [`netlify.toml`](netlify.toml) ให้แล้ว (build command + SPA redirect `/* → /index.html`
เพื่อให้ reload/เปิดลิงก์ตรงบน deep route เช่น `/summary`, `/bill/xxx`, `/join/xxx` ไม่ 404)

ทำตามลำดับนี้:

1. **เตรียม Supabase ก่อน** (ถ้าจะเปิด group mode) — ทำตามหัวข้อ "กลุ่มหลายคน real-time" ด้านบนให้ครบ:
   สร้าง project → รัน `schema.sql` → เปิด Anonymous sign-in → เก็บค่า
   `EXPO_PUBLIC_SUPABASE_URL` + `EXPO_PUBLIC_SUPABASE_ANON_KEY` ไว้
   > ข้ามขั้นนี้ได้ถ้าอยากได้แค่ local-only (เว็บใช้งานคนเดียว ไม่มีแท็บกลุ่ม)
2. **push โค้ดขึ้น GitHub** (repo ต้องมี `netlify.toml` ที่เพิ่งเพิ่ม)
3. **เชื่อม Netlify**: https://netlify.com → Add new site → Import from Git → เลือก repo
   — build settings อ่านจาก `netlify.toml` อัตโนมัติ ไม่ต้องกรอก
4. **ใส่ env** (ถ้าเปิด group mode): Site configuration → Environment variables → เพิ่ม
   `EXPO_PUBLIC_SUPABASE_URL` + `EXPO_PUBLIC_SUPABASE_ANON_KEY` จากขั้น 1 (ชื่อ Key ต้องขึ้นต้น `EXPO_PUBLIC_` เป๊ะ)
   > anon key ถูก inline เข้า bundle เป็น **public โดยตั้งใจ** — ความปลอดภัยพึ่ง RLS (ต้องรัน `patch-004` แล้ว)
   > ⚠️ Expo inline env **ตอน build** — เพิ่ม/แก้ env แล้วต้อง **re-deploy** (Deploys → Trigger deploy) ค่าถึงจะเข้า bundle
5. **Deploy** → ได้ URL `https://<ชื่อ>.netlify.app` (auto-deploy ทุกครั้งที่ push)
   ยืนยัน group mode: แท็บ **"กลุ่ม"** โผล่ + สร้างกลุ่ม/เข้ากลุ่มผ่านลิงก์เชิญได้
6. **ปิดท้าย** (group mode): กลับไป Supabase → Authentication → URL Configuration →
   เพิ่ม URL Netlify เข้า Site URL

## โครงสร้าง

```
app/                 หน้าจอ (expo-router, file-based routing)
  index.tsx          หน้าแรก (onboarding 3 ขั้น + ปุ่มลัด หารคนเดียว/หลายคน/เริ่มใหม่)
  members.tsx        จัดการสมาชิก
  bills.tsx          รายการบิล
  bill/[id].tsx      รายละเอียดบิล
  summary.tsx        สรุปหารเงิน + checklist + แชร์รูป + location
  me.tsx             สรุปของฉัน (ต้องโอน/ต้องรับ)
  group.tsx          สร้าง/จัดการกลุ่ม + QR/ลิงก์เชิญ
  join/[code].tsx    เข้าร่วมกลุ่มจาก deep link
src/
  domain/types.ts    โดเมนหลัก
  domain/split.ts    ตรรกะการหาร + settle-up
  utils/geo.ts       คำนวณระยะทาง (geofence)
  utils/id.ts        uuid + โค้ดเชิญ
  ui/index.ts        palette 2 ชุด (สว่าง/มืด) + helper แสดงผล (pure)
  ui/theme.ts        hook useTheme() — เลือก palette ตามธีมใน store
  ui/share.ts        จับภาพ View export เป็นรูป (web/native)
  data/store.tsx     state + persist dual-mode (AsyncStorage / Supabase)
  data/supabase.ts   Supabase client (null ถ้าไม่มี env)
  data/remote.ts     map row ↔ โดเมน + subscribe realtime
tests/e2e/           Playwright E2E (web build, local mode)
tests/unit/          เทส logic ล้วน (สูตรหาร/utils/ui helper)
tests/server/        static server เล็ก ๆ ที่ใช้เสิร์ฟ build ตอนรัน E2E
docs/                SPEC.md, architecture.md, adr/
infra/supabase/      schema.sql + patch-NNN-*.sql (ต้องรันเอง) + README ขั้นตอนติดตั้ง
scripts/             smoke-supabase.mjs (เช็ก backend ก่อนใช้ group mode) + keepalive.mjs (กัน Supabase pause) + cleanup-stale.mjs (ลบกลุ่มค้าง)
config/              .env.example
```

รายละเอียดพฤติกรรมแต่ละหน้า/สูตรหาร: [docs/SPEC.md](docs/SPEC.md) · ภาพรวมเลเยอร์ + สารบัญ ADR: [docs/architecture.md](docs/architecture.md) · แนวปฏิบัติการเขียนโค้ด: [CLAUDE.md](CLAUDE.md)

## ไอเดียต่อยอด (ยังไม่ได้ทำ)

- สแกนใบเสร็จด้วย OCR/AI ดึงรายการอัตโนมัติ
- Geofence อัตโนมัติจับเวลามา–กลับเอง (ตอนนี้กดปุ่มเช็กเอง)
- สร้าง QR PromptPay จากยอดจริงให้สแกนโอน (ตอนนี้คัดลอกเบอร์พร้อมเพย์ได้เท่านั้น)
- กลุ่มเพื่อนประจำ + ประวัติการหาร (ปิดกลุ่มตอนนี้ = ลบถาวร ไม่เก็บย้อนหลัง)
- login เต็มรูป (link anonymous → บัญชีถาวร) + presence ใครกำลังแก้บิลไหน

> ทำเสร็จแล้ว (เคยอยู่ในลิสต์นี้): กลุ่มหลายคน real-time ผ่าน Supabase · เข้าร่วมด้วย invite link/QR · พร้อมเพย์ให้คัดลอกตอนโอน · checklist "โอนแล้ว" + ปิดกลุ่ม · แชร์การ์ดสรุปเป็นรูป
