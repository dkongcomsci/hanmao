import { Page, expect, test } from '@playwright/test';
import { confirmPopup, freshPage, openTab, visibleText } from './helpers';

/** เพิ่มสมาชิกแบบ inline บนหน้า Single-Hub (ไม่มี popup) */
async function quickAddMember(
  page: Page,
  name: string,
  consumes?: 'ทั้งสอง' | 'อาหาร' | 'เครื่องดื่ม',
) {
  await page.getByLabel('ชื่อสมาชิก').fill(name);
  if (consumes) {
    await page.getByRole('button', { name: `กิน ${consumes}` }).click();
  }
  await page.getByRole('button', { name: 'เพิ่มสมาชิก' }).click();
  await expect(page.getByRole('button', { name: new RegExp(`^สมาชิก ${name} `) })).toBeVisible();
}

/** เพิ่มบิลเร็วแบบ inline บนหน้า Single-Hub */
async function quickAddBill(page: Page, name: string, amount: string, payer: string) {
  if (name) {
    await page.getByPlaceholder(/^ชื่อบิล/).fill(name);
  }
  await page.getByLabel('ยอดรวมบิล').fill(amount);
  await page.getByRole('button', { name: `คนจ่าย ${payer}` }).click();
  await page.getByRole('button', { name: 'เพิ่มบิลนี้' }).click();
}

test.describe('หน้าแรก Single-Hub: Progressive Unlock', () => {
  test('เพิ่มสมาชิก → ปลดล็อกขั้น 2 → เพิ่มบิลเร็ว → ปลดล็อกขั้น 3 พร้อมยอดสรุป', async ({
    page,
  }) => {
    await freshPage(page, '/');

    // ขั้น 1: เพิ่มสมาชิก 2 คนแบบ inline (รองรับพับ/กางพร้อมเพย์)
    await page.getByRole('button', { name: 'พร้อมเพย์ ไม่บังคับ' }).click();
    await expect(page.getByRole('textbox', { name: 'พร้อมเพย์' })).toBeVisible();
    await page.getByRole('button', { name: 'พร้อมเพย์ ไม่บังคับ' }).click();

    await quickAddMember(page, 'แดง');
    // ขั้น 2 ปลดล็อกแล้ว แต่ขั้น 3 ยังล็อกอยู่
    await expect(page.getByText('ใครออกเงินบิลนี้?')).toBeVisible();
    await expect(
      page.getByText('เพิ่มบิลที่สมบูรณ์อย่างน้อย 1 บิล เพื่อดูยอดรวมและรายการโอนพร้อมเพย์'),
    ).toBeVisible();

    await quickAddMember(page, 'ดำ');

    // ขั้น 2: เพิ่มบิลเร็ว 100 บาท จ่ายโดยแดง
    await quickAddBill(page, 'บิลข้าว', '100', 'แดง');

    // ขั้น 3 ปลดล็อก: แสดงยอดรวมทั้งหมด + จำนวนรายการโอนตรงกับหน้าสรุป
    await expect(page.getByText('ยอดรวมทั้งหมด')).toBeVisible();
    await expect(page.getByText('฿100.00').first()).toBeVisible();
    await expect(page.getByText('1 รายการ')).toBeVisible();
    await expect(page.getByRole('button', { name: 'ดูสรุปและโอนพร้อมเพย์' })).toBeVisible();
  });

  test('หลายบิล → ยอดรวมทั้งหมดเท่าผลบวกของทุกบิล และตรงกับหน้าสรุป', async ({ page }) => {
    await freshPage(page, '/');
    await quickAddMember(page, 'แดง');
    await quickAddMember(page, 'ดำ');

    await quickAddBill(page, 'บิลข้าว', '100', 'แดง');
    await quickAddBill(page, 'บิลเหล้า', '250.50', 'ดำ');

    await expect(page.getByText('฿350.50').first()).toBeVisible();

    await page.getByRole('button', { name: 'ดูสรุปและโอนพร้อมเพย์' }).click();
    await expect(page).toHaveURL(/\/summary/);
    await expect(visibleText(page, 'ยอดรวมทุกบิล')).toBeVisible();
    await expect(visibleText(page, '฿350.50').first()).toBeVisible();
  });

  test('ตั้งค่าละเอียด (VAT / SC) → ยอดรวมบนหน้าแรกคำนวณรวม VAT และ SC ด้วย', async ({
    page,
  }) => {
    await freshPage(page, '/');
    await quickAddMember(page, 'แดง');
    await quickAddMember(page, 'ดำ');

    await page.getByPlaceholder(/^ชื่อบิล/).fill('บิลร้านอาหาร');
    await page.getByLabel('ยอดรวมบิล').fill('100');
    await page.getByRole('button', { name: 'คนจ่าย แดง' }).click();
    await page.getByRole('button', { name: 'ตั้งค่าละเอียด แยกเมนู VAT Service Charge' }).click();

    await expect(page).toHaveURL(/\/bill\//);
    await page.getByRole('button', { name: 'แสดงตัวเลือกเพิ่มเติม' }).click();
    await page.getByRole('textbox', { name: 'ค่าบริการ เปอร์เซ็นต์' }).fill('10');
    await page.getByRole('textbox', { name: 'ภาษีมูลค่าเพิ่ม เปอร์เซ็นต์' }).fill('7');
    await page.getByRole('button', { name: 'บันทึกบิล' }).click();
    await page.getByRole('button', { name: 'ไปหน้าบิลทั้งหมด' }).click();

    await openTab(page, 'home');
    // 100 + 10 (SC) + 7.70 (VAT on 110) = 117.70
    await expect(visibleText(page, '฿117.70').first()).toBeVisible();
  });

  test('กดลิงก์ จัดการ › และ ดูทั้งหมด › พาไปหน้าสมาชิกและหน้าบิลได้', async ({ page }) => {
    await freshPage(page, '/');
    await quickAddMember(page, 'แดง');
    await quickAddBill(page, 'บิลข้าว', '100', 'แดง');

    await page.getByRole('button', { name: 'แก้ไขสมาชิกทั้งหมด' }).click();
    await expect(page).toHaveURL(/\/members/);

    await openTab(page, 'home');
    await page.getByRole('button', { name: 'ดูบิลทั้งหมด' }).click();
    await expect(page).toHaveURL(/\/bills/);
  });

  test('กด เริ่มใหม่ → ลบข้อมูลทั้งหมดและล็อกขั้น 2-3 กลับคืน', async ({ page }) => {
    await freshPage(page, '/');
    await quickAddMember(page, 'แดง');
    await quickAddBill(page, 'บิลข้าว', '100', 'แดง');

    await page.getByRole('button', { name: 'เริ่มใหม่' }).click();
    await confirmPopup(page);

    await expect(page.getByText('เพิ่มสมาชิกอย่างน้อย 1 คนด้านบนก่อน เพื่อปลดล็อกการใส่บิล')).toBeVisible();
    await expect(
      page.getByText('เพิ่มบิลที่สมบูรณ์อย่างน้อย 1 บิล เพื่อดูยอดรวมและรายการโอนพร้อมเพย์'),
    ).toBeVisible();
    await expect(page.getByRole('button', { name: 'เริ่มใหม่' })).toBeDisabled();
  });

  test('reload หน้าแรก → ข้อมูลและยอดรวมยังคงอยู่ครบ', async ({ page }) => {
    await freshPage(page, '/');
    await quickAddMember(page, 'แดง');
    await quickAddMember(page, 'ดำ');
    await quickAddBill(page, 'บิลข้าว', '99.99', 'แดง');
    await expect(page.getByText('฿99.99').first()).toBeVisible();

    await page.reload();
    await page.waitForLoadState('networkidle');
    await expect(page.getByText('฿99.99').first()).toBeVisible();
    await expect(page.getByText('มีสมาชิกแล้ว 2 คน')).toBeVisible();
  });
});
