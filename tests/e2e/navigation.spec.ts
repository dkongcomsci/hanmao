import { expect, test } from '@playwright/test';
import { freshPage, openTab, visibleText } from './helpers';

test.describe('Navigation + Progressive Unlock Single-Hub', () => {
  test('หน้าแรกแสดง progress bar 3 ขั้น และล็อกขั้น 2-3 เมื่อยังไม่มีสมาชิก', async ({ page }) => {
    await freshPage(page, '/');

    await expect(page.getByText('1. เพิ่มคน').first()).toBeVisible();
    await expect(page.getByText('2. ใส่บิล').first()).toBeVisible();
    await expect(page.getByText('3. สรุป/โอน').first()).toBeVisible();

    // ขั้น 1 ปลดล็อกเสมอ
    await expect(page.getByLabel('ชื่อสมาชิก')).toBeVisible();
    // ขั้น 2 และ 3 ถูกล็อก
    await expect(page.getByText('เพิ่มสมาชิกอย่างน้อย 1 คนด้านบนก่อน เพื่อปลดล็อกการใส่บิล')).toBeVisible();
    await expect(
      page.getByText('เพิ่มบิลที่สมบูรณ์อย่างน้อย 1 บิล เพื่อดูยอดรวมและรายการโอนพร้อมเพย์'),
    ).toBeVisible();

    // ปุ่มเริ่มใหม่ปิดใช้งานเมื่อยังไม่มีข้อมูล
    await expect(page.getByRole('button', { name: 'เริ่มใหม่' })).toBeDisabled();
  });

  test('ปุ่ม กลุ่ม / QR พาไปหน้ากลุ่ม', async ({ page }) => {
    await freshPage(page, '/');
    await page.getByRole('button', { name: 'กลุ่ม / QR' }).click();
    await expect(page).toHaveURL(/\/group/);
  });

  test('แท็บด้านล่างมี 3 แท็บ และสลับหน้าได้', async ({ page }) => {
    await freshPage(page, '/');
    await expect(page.getByRole('tab')).toHaveCount(3);

    await openTab(page, 'summary');
    await expect(visibleText(page, 'ยังไม่มีบิล')).toBeVisible();

    await openTab(page, 'me');
    await expect(visibleText(page, /ยังไม่มีสมาชิก|คุณคือใคร/)).toBeVisible();

    await openTab(page, 'home');
    await expect(page.getByLabel('ชื่อสมาชิก')).toBeVisible();
  });
});
