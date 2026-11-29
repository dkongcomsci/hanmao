import { createClient } from '@supabase/supabase-js';
import { expect, test } from '@playwright/test';
import { addMember, confirmPopup, createBill, freshPage } from './helpers';

const SUPABASE_URL = process.env.EXPO_PUBLIC_SUPABASE_URL;
const SUPABASE_ANON_KEY = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

test.describe('Group mode: Supabase Realtime + Postgres sync', () => {
  test.skip(
    !SUPABASE_URL || !SUPABASE_ANON_KEY,
    'EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY must be set',
  );

  test('สร้างกลุ่ม + เข้าร่วม + sync สมาชิก/บิล/โอนแล้วแบบเรียลไทม์ + persist หลัง reload', async ({
    browser,
  }) => {
    const hostContext = await browser.newContext();
    const joinerContext = await browser.newContext();
    const hostPage = await hostContext.newPage();
    const joinerPage = await joinerContext.newPage();

    const logs: string[] = [];
    const attachLogs = (label: string, page: typeof hostPage) => {
      page.on('pageerror', (err) => logs.push(`[${label} pageerror] ${err.message}`));
      page.on('console', (msg) => {
        if (msg.type() === 'error' || msg.type() === 'warning') {
          logs.push(`[${label} console.${msg.type()}] ${msg.text()}`);
        }
      });
    };
    attachLogs('host', hostPage);
    attachLogs('joiner', joinerPage);

    const verifier = createClient(SUPABASE_URL!, SUPABASE_ANON_KEY!, {
      auth: { persistSession: false },
    });

    let groupId: string | null = null;

    try {
      // --- 1. Host A สร้างกลุ่มใหม่ ---
      const groupName = `วงเทส-${Date.now()}`;
      await freshPage(hostPage, '/group');
      await hostPage.getByLabel('ชื่อกลุ่ม').fill(groupName);
      await hostPage.getByRole('button', { name: 'สร้างกลุ่มใหม่' }).click();

      await expect(hostPage.getByText('โค้ดเชิญ')).toBeVisible({ timeout: 15_000 });
      const codeAria = await hostPage.getByLabel(/^โค้ดเชิญ /).getAttribute('aria-label');
      expect(codeAria).toBeTruthy();
      const inviteCode = codeAria!.replace('โค้ดเชิญ ', '').trim();

      // --- 2. Verifier client เข้าร่วมกลุ่มผ่าน join_group RPC เพื่อตรวจ Postgres โดยตรง ---
      const { error: authErr } = await verifier.auth.signInAnonymously();
      expect(authErr).toBeNull();
      const { data: joinedGid, error: joinErr } = await verifier.rpc('join_group', {
        code: inviteCode,
      });
      expect(joinErr).toBeNull();
      expect(joinedGid).toBeTruthy();
      groupId = joinedGid as string;

      // --- 3. Joiner B เข้าร่วมกลุ่มผ่าน /join/<code> และเพิ่มตัวเองเป็นสมาชิก "บี" ---
      await freshPage(joinerPage, `/join/${inviteCode}`);
      await expect(joinerPage.getByText(`เข้าร่วม “${groupName}” แล้ว 🎉`)).toBeVisible({
        timeout: 15_000,
      });
      await joinerPage.getByLabel('ชื่อของคุณ').fill('บี');
      await joinerPage.getByRole('button', { name: 'เข้าร่วมเป็นสมาชิกใหม่' }).click();
      await expect(joinerPage).toHaveURL(/\/summary/, { timeout: 15_000 });

      // ตรวจ Postgres ทันทีหลัง Joiner B กดเข้าร่วม: ยืนยันว่า "บี" ถูก insert จริง
      await expect
        .poll(
          async () => {
            const { data, error } = await verifier
              .from('members')
              .select('name')
              .eq('group_id', groupId!);
            if (error) throw error;
            return data?.map((m) => m.name) ?? [];
          },
          { timeout: 10_000, message: `Postgres missing "บี"; browser logs: ${logs.join(' | ')}` },
        )
        .toContain('บี');

      // Host A เห็น "บี" ในกลุ่มแบบเรียลไทม์
      await expect(hostPage.getByText('บี', { exact: true })).toBeVisible({
        timeout: 15_000,
      });

      // --- 4. Realtime member sync: Host A เพิ่มสมาชิก "เอ" → Joiner B + Postgres เห็น ---
      await hostPage.goto('/members');
      await hostPage.waitForLoadState('networkidle');
      await addMember(hostPage, 'เอ');

      await joinerPage.goto('/members');
      await joinerPage.waitForLoadState('networkidle');
      await expect(joinerPage.getByText('เอ', { exact: true })).toBeVisible({ timeout: 15_000 });

      const { data: dbMembers, error: memErr } = await verifier
        .from('members')
        .select('name')
        .eq('group_id', groupId);
      expect(memErr).toBeNull();
      expect(dbMembers?.map((m) => m.name).sort()).toEqual(['บี', 'เอ'].sort());

      // --- 5. Realtime bill/item sync + reload persistence ---
      await createBill(hostPage, 'บิลหมูกระทะ', {
        payer: 'เอ',
        items: [{ name: 'หมู', price: '200' }],
      });

      // Joiner B เปิดหน้า /summary → เห็นบิลและยอดโอนแบบเรียลไทม์
      await joinerPage.goto('/summary');
      await joinerPage.waitForLoadState('networkidle');
      await expect(joinerPage.getByText('฿200.00').first()).toBeVisible({ timeout: 15_000 });
      await expect(joinerPage.getByRole('checkbox', { name: 'บี โอนให้ เอ แล้ว' })).toBeVisible({
        timeout: 15_000,
      });

      // ตรวจ Postgres: bills + bill_items มีข้อมูลครบ
      const { data: dbBills, error: billErr } = await verifier
        .from('bills')
        .select('id, name')
        .eq('group_id', groupId);
      expect(billErr).toBeNull();
      expect(dbBills).toHaveLength(1);
      expect(dbBills![0].name).toBe('บิลหมูกระทะ');

      const { data: dbItems, error: itemErr } = await verifier
        .from('bill_items')
        .select('name, price')
        .eq('bill_id', dbBills![0].id);
      expect(itemErr).toBeNull();
      expect(dbItems).toHaveLength(1);
      expect(dbItems![0].name).toBe('หมู');
      expect(Number(dbItems![0].price)).toBe(200);

      // Reload persistence: Joiner B reload แล้วยังเห็นข้อมูลเดิม
      await joinerPage.reload();
      await joinerPage.waitForLoadState('networkidle');
      await expect(joinerPage.getByText('฿200.00').first()).toBeVisible({ timeout: 15_000 });
      await expect(joinerPage.getByRole('checkbox', { name: 'บี โอนให้ เอ แล้ว' })).toBeVisible({
        timeout: 15_000,
      });

      // --- 6. Realtime settlement checklist sync ---
      await hostPage.goto('/summary');
      await hostPage.waitForLoadState('networkidle');
      await hostPage.getByRole('checkbox', { name: 'บี โอนให้ เอ แล้ว' }).click();

      // Joiner B เห็นสถานะโอนแล้วอัปเดตแบบเรียลไทม์
      await expect(joinerPage.getByText('โอนแล้ว 1/1 รายการ')).toBeVisible({ timeout: 15_000 });
      await expect(joinerPage.getByRole('checkbox', { name: 'บี โอนให้ เอ แล้ว' })).toHaveAttribute(
        'aria-checked',
        'true',
      );

      // ตรวจ Postgres: groups.settlements มี 1 รายการ
      const { data: dbGroup, error: grpErr } = await verifier
        .from('groups')
        .select('settlements')
        .eq('id', groupId)
        .single();
      expect(grpErr).toBeNull();
      expect(Array.isArray(dbGroup?.settlements)).toBe(true);
      expect(dbGroup!.settlements).toHaveLength(1);
    } catch (e) {
      if (logs.length > 0) {
        console.error('Browser console/pageerror logs:\n' + logs.join('\n'));
      }
      throw e;
    } finally {
      // --- 7. Cleanup ---
      if (groupId) {
        // ออกจากกลุ่มทั้งสองฝั่ง + ล้างข้อมูลใน Postgres เท่าที่ RLS อนุญาต
        await hostPage.goto('/group').catch(() => {});
        const leaveBtn = hostPage.getByRole('button', { name: 'ออกจากกลุ่ม' });
        if (await leaveBtn.isVisible().catch(() => false)) {
          await leaveBtn.click();
          await confirmPopup(hostPage).catch(() => {});
        }
        await verifier.from('group_participants').delete().eq('group_id', groupId);
      }
      await hostContext.close();
      await joinerContext.close();
    }
  });
});
