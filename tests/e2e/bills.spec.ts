import { expect, test } from '@playwright/test';
import { addMember, createBill, freshPage, openTab } from './helpers';

/**
 * popup wizard สร้างบิล 2 ขั้น (src/ui/BillWizard.tsx) — แทนฟอร์ม inline เดิมบนหน้า /bills
 *   ขั้น 1: ชื่อบิล + เลือกคนจ่าย (ปุ่ม "ถัดไป" ปิดจนเลือกคนจ่าย)
 *   ขั้น 2: เพิ่มเมนู (ปุ่ม "สร้างบิล" ปิดจนมีเมนู ≥ 1)
 *   ขั้น done: ไปหน้าสรุป / ดูบิลทั้งหมด
 * บิลที่ได้ = หมวด "รวม" + หารเท่ากัน + มีคนจ่าย+เมนู → เข้าสรุปทันที
 */

test.describe('wizard เพิ่มบิล: การควบคุมแต่ละขั้น', () => {
  test('ขั้น 1: ปุ่ม "ถัดไป" ปิดไว้จนกว่าจะเลือกคนจ่าย', async ({ page }) => {
    await freshPage(page, '/members');
    await addMember(page, 'แดง');

    await page.goto('/bills');
    await page.waitForLoadState('networkidle');
    await page.getByRole('button', { name: 'เพิ่มบิลใหม่' }).click();

    await expect(page.getByText('ขั้น 1/2')).toBeVisible();
    const next = page.getByRole('button', { name: 'ถัดไป' });
    // ยังไม่เลือกคนจ่าย → ปิดอยู่
    await expect(next).toBeDisabled();

    await page.getByRole('button', { name: 'คนออกเงิน แดง' }).click();
    await expect(next).toBeEnabled();
  });

  test('ขั้น 2: ปุ่ม "สร้างบิล" ปิดไว้จนกว่าจะมีเมนูอย่างน้อย 1 รายการ', async ({ page }) => {
    await freshPage(page, '/members');
    await addMember(page, 'แดง');

    await page.goto('/bills');
    await page.waitForLoadState('networkidle');
    await page.getByRole('button', { name: 'เพิ่มบิลใหม่' }).click();
    await page.getByRole('button', { name: 'คนออกเงิน แดง' }).click();
    await page.getByRole('button', { name: 'ถัดไป' }).click();

    await expect(page.getByText('ขั้น 2/2')).toBeVisible();
    const create = page.getByRole('button', { name: 'สร้างบิล' });
    await expect(create).toBeDisabled();
    // ปุ่มเพิ่มเมนูก็ปิดจนกรอกครบทั้งชื่อ+ราคา
    await expect(page.getByRole('button', { name: 'เพิ่มเมนู' })).toBeDisabled();

    await page.getByLabel('ชื่อเมนู').fill('ข้าวผัด');
    await page.getByLabel('ราคาเมนู').fill('80');
    await page.getByRole('button', { name: 'เพิ่มเมนู' }).click();
    await expect(create).toBeEnabled();
  });

  test('ย้อนกลับ/ถัดไป ระหว่างขั้น → ค่าที่กรอกไว้ไม่หาย', async ({ page }) => {
    await freshPage(page, '/members');
    await addMember(page, 'แดง');
    await addMember(page, 'ดำ');

    await page.goto('/bills');
    await page.waitForLoadState('networkidle');
    await page.getByRole('button', { name: 'เพิ่มบิลใหม่' }).click();

    await page.getByLabel('ชื่อบิล').fill('บิลปิ้งย่าง');
    await page.getByRole('button', { name: 'คนออกเงิน ดำ' }).click();
    await page.getByRole('button', { name: 'ถัดไป' }).click();

    await page.getByLabel('ชื่อเมนู').fill('เนื้อสไลด์');
    await page.getByLabel('ราคาเมนู').fill('199');
    await page.getByRole('button', { name: 'เพิ่มเมนู' }).click();
    await expect(page.getByText('เนื้อสไลด์', { exact: true })).toBeVisible();

    // ย้อนกลับไปขั้น 1 → ชื่อบิลและคนจ่ายที่เลือกไว้ต้องยังอยู่
    await page.getByRole('button', { name: 'ย้อนกลับ' }).click();
    await expect(page.getByText('ขั้น 1/2')).toBeVisible();
    await expect(page.getByLabel('ชื่อบิล')).toHaveValue('บิลปิ้งย่าง');
    await expect(page.getByRole('button', { name: 'คนออกเงิน ดำ' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );

    // ไปขั้น 2 อีกครั้ง → เมนูที่เพิ่มไว้ต้องยังอยู่
    await page.getByRole('button', { name: 'ถัดไป' }).click();
    await expect(page.getByText('เนื้อสไลด์', { exact: true })).toBeVisible();
  });

  test('ลบเมนูในขั้น 2 → เมนูหายและปุ่มสร้างบิลปิดอีกครั้ง', async ({ page }) => {
    await freshPage(page, '/members');
    await addMember(page, 'แดง');

    await page.goto('/bills');
    await page.waitForLoadState('networkidle');
    await page.getByRole('button', { name: 'เพิ่มบิลใหม่' }).click();
    await page.getByRole('button', { name: 'คนออกเงิน แดง' }).click();
    await page.getByRole('button', { name: 'ถัดไป' }).click();
    await page.getByLabel('ชื่อเมนู').fill('ข้าวผัด');
    await page.getByLabel('ราคาเมนู').fill('80');
    await page.getByRole('button', { name: 'เพิ่มเมนู' }).click();
    await expect(page.getByRole('button', { name: 'สร้างบิล' })).toBeEnabled();

    // ลบเมนู (ลบทันที ไม่มี popup ยืนยันใน wizard)
    await page.getByRole('button', { name: 'ลบเมนู ข้าวผัด' }).click();
    await expect(page.getByText('ข้าวผัด', { exact: true })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'สร้างบิล' })).toBeDisabled();
  });

  test('ยกเลิกในขั้น 1 → ปิด popup ไม่สร้างบิล', async ({ page }) => {
    await freshPage(page, '/members');
    await addMember(page, 'แดง');

    await page.goto('/bills');
    await page.waitForLoadState('networkidle');
    await page.getByRole('button', { name: 'เพิ่มบิลใหม่' }).click();
    await page.getByLabel('ชื่อบิล').fill('บิลที่จะยกเลิก');
    await page.getByRole('button', { name: 'ยกเลิก' }).click();

    // popup ปิด (ไม่เห็น badge ขั้น) และยังไม่มีบิล
    await expect(page.getByText('ขั้น 1/2')).toHaveCount(0);
    await expect(page.getByText('ยังไม่มีบิล')).toBeVisible();
  });

  test('ยังไม่มีสมาชิก → ไม่มี chip คนจ่าย แต่มีลิงก์ไปเพิ่มสมาชิก', async ({ page }) => {
    await freshPage(page, '/bills');
    await page.getByRole('button', { name: 'เพิ่มบิลใหม่' }).click();

    await expect(page.getByText('ยังไม่มีสมาชิก — แตะเพื่อไปเพิ่ม')).toBeVisible();
    await expect(page.getByRole('button', { name: 'ถัดไป' })).toBeDisabled();

    // แตะลิงก์ → ไปหน้าสมาชิก + popup ปิด
    await page.getByRole('button', { name: 'ไปหน้าเพิ่มสมาชิก' }).click();
    await expect(page.getByPlaceholder('ชื่อสมาชิก')).toBeVisible();
    expect(new URL(page.url()).pathname).toBe('/members');
  });
});

test.describe('wizard เพิ่มบิล: ผลลัพธ์ของบิลที่สร้าง', () => {
  test('สร้างบิลครบ → บิลโผล่ในรายการ หมวด "รวม" และเข้าสรุปได้ (ไม่มี ⚠️)', async ({ page }) => {
    await freshPage(page, '/members');
    await addMember(page, 'แดง');
    await addMember(page, 'ดำ');

    await createBill(page, 'บิลหมูกระทะ', {
      payer: 'แดง',
      items: [{ name: 'หมูกระทะ', price: '200' }],
    });

    // หน้า /bills: การ์ดบิล หมวด "รวม" + หารเท่ากัน + ไม่มีป้ายยังไม่เข้าสรุป
    await expect(page.getByText('บิลหมูกระทะ', { exact: true })).toBeVisible();
    await expect(page.getByText('รวม · หารเท่ากัน · 1 เมนู')).toBeVisible();
    await expect(page.getByText('คนจ่าย: แดง')).toBeVisible();
    await expect(page.getByText('⚠️ ยังไม่เข้าสรุป', { exact: false })).toHaveCount(0);

    // หน้าสรุป: เข้าสรุปได้ทันที ยอดรวม 200 (หาร 2 คน คนละ 100)
    await openTab(page, 'summary');
    await expect(page.getByText('฿200.00').first()).toBeVisible();
    await expect(page.getByRole('checkbox', { name: 'ดำ โอนให้ แดง แล้ว' })).toBeVisible();
  });

  test('หลายเมนูใน wizard → ยอดรวมเท่าผลบวกทุกเมนู', async ({ page }) => {
    await freshPage(page, '/members');
    await addMember(page, 'แดง');

    await createBill(page, 'บิลหลายเมนู', {
      payer: 'แดง',
      items: [
        { name: 'ข้าวผัด', price: '80' },
        { name: 'ต้มยำ', price: '120' },
      ],
    });

    await expect(page.getByText('รวม · หารเท่ากัน · 2 เมนู')).toBeVisible();
    await openTab(page, 'summary');
    // 80 + 120 = 200
    await expect(page.getByText('฿200.00').first()).toBeVisible();
  });

  test('ขั้น done: ปุ่ม "สรุปหารเงิน" พาไปหน้าสรุป', async ({ page }) => {
    await freshPage(page, '/members');
    await addMember(page, 'แดง');

    await page.goto('/bills');
    await page.waitForLoadState('networkidle');
    await page.getByRole('button', { name: 'เพิ่มบิลใหม่' }).click();
    await page.getByLabel('ชื่อบิล').fill('บิลกาแฟ');
    await page.getByRole('button', { name: 'คนออกเงิน แดง' }).click();
    await page.getByRole('button', { name: 'ถัดไป' }).click();
    await page.getByLabel('ชื่อเมนู').fill('ลาเต้');
    await page.getByLabel('ราคาเมนู').fill('60');
    await page.getByRole('button', { name: 'เพิ่มเมนู' }).click();
    await page.getByRole('button', { name: 'สร้างบิล' }).click();

    await expect(page.getByText('สร้างบิลแล้ว ✅')).toBeVisible();
    await page.getByRole('button', { name: 'ไปหน้าสรุปหารเงิน' }).click();

    expect(new URL(page.url()).pathname).toBe('/summary');
    await expect(page.getByText('฿60.00').first()).toBeVisible();
  });
});
