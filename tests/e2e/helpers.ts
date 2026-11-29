import { Page, expect } from '@playwright/test';

/**
 * ทุกคีย์ที่ store เขียนลง storage — ต้องล้างให้ครบ ไม่งั้นข้อมูลจากเทสก่อนค้างข้ามเทส
 * (ยืนยันชื่อคีย์จาก src/data/store.tsx)
 * - hanmao:state:v1   สมาชิก/บิล/settlements
 * - hanmao:session:v1 อยู่กลุ่มไหน + เราเป็น member ไหนในกลุ่ม (group mode)
 * - hanmao:me:v1      "ฉันคือ member ไหน" (local mode) → ถ้าค้าง แท็บ "ฉัน" จะเห็นคนของเทสก่อน
 * - hanmao:theme:v1   ธีมสว่าง/มืด (device preference) → ถ้าค้าง เทส default=dark จะแดงมั่ว
 */
export const STORAGE_KEYS = [
  'hanmao:state:v1',
  'hanmao:session:v1',
  'hanmao:me:v1',
  'hanmao:theme:v1',
] as const;

/** เปิดหน้า แล้วล้าง state เดิมใน localStorage ให้เริ่มสะอาดทุกเทส */
export async function freshPage(page: Page, path = '/') {
  await page.goto(path);
  await page.evaluate((keys) => {
    for (const k of keys) window.localStorage.removeItem(k);
  }, STORAGE_KEYS as unknown as string[]);
  await page.reload();
  await page.waitForLoadState('networkidle');
}

/** เพิ่มสมาชิกผ่าน UI หน้า /members */
export async function addMember(page: Page, name: string, consumes?: 'ทั้งสอง' | 'อาหาร' | 'เครื่องดื่ม') {
  await page.getByPlaceholder('ชื่อสมาชิก').fill(name);
  if (consumes) {
    // เลือก chip ในฟอร์ม (อันแรกของหน้า)
    await page.getByText(consumes, { exact: true }).first().click();
  }
  await page.getByText('+ เพิ่มสมาชิก').click();
  // หลังเพิ่ม จะมี popup ถามปลายทาง (ไปหน้าบิล / เพิ่มสมาชิกต่อ) — เลือกอยู่หน้าเดิมเพื่อเพิ่มคนอื่นต่อ
  await page.getByRole('button', { name: 'เพิ่มสมาชิกต่อ' }).click();
  await expect(page.getByText(name).first()).toBeVisible();
}

/** รายการเมนูที่ส่งให้ wizard (ชื่อ + ราคาเป็น string เหมือนที่พิมพ์จริง) */
type WizardItem = { name: string; price: string };

/**
 * สร้างบิลใหม่ผ่าน popup wizard 2 ขั้น (แทนฟอร์ม inline เดิม — ดู src/ui/BillWizard.tsx)
 *
 * flow ใหม่บังคับให้บิลสมบูรณ์ตั้งแต่สร้าง: ต้องเลือก **คนจ่าย** + มี **เมนู ≥ 1**
 * (สร้างบิลเปล่าไม่ได้อีกแล้ว) บิลที่ได้ = หมวด "รวม" (mixed) + หารเท่ากัน + เข้าสรุปทันที
 * และ commit ลง store ทันที (ไม่ต้องกดบันทึกซ้ำ) → เห็นในหน้าสรุป/หน้าแรกได้เลย
 *
 * จบด้วยปุ่ม "ดูบิลทั้งหมด" ในขั้น done → **อยู่หน้า /bills** (ไม่เข้าหน้ารายละเอียด)
 * ถ้าต้องแก้บิลต่อให้เรียก `openBill(page, name)` เพื่อเข้าหน้ารายละเอียด
 *
 * หมายเหตุ: ต้องมีสมาชิกชื่อ `payer` อยู่แล้ว (ไม่งั้น chip คนจ่ายไม่มีให้เลือก)
 */
export async function createBill(
  page: Page,
  name: string,
  opts: { payer: string; items: WizardItem[] },
) {
  await page.goto('/bills');
  await page.waitForLoadState('networkidle');
  await page.getByRole('button', { name: 'เพิ่มบิลใหม่' }).click();

  // ขั้น 1: ชื่อบิล + เลือกคนจ่าย → ถัดไป
  await page.getByPlaceholder('เช่น ร้านหมูกระทะ / เบียร์รอบ 2').fill(name);
  await page.getByRole('button', { name: `คนออกเงิน ${opts.payer}` }).locator('visible=true').click();
  await page.getByRole('button', { name: 'ถัดไป' }).click();

  // ขั้น 2: เพิ่มเมนูทีละรายการ
  for (const it of opts.items) {
    await page.getByLabel('ชื่อเมนู', { exact: true }).locator('visible=true').fill(it.name);
    await page.getByLabel('ราคาเมนู', { exact: true }).locator('visible=true').fill(it.price);
    await page.getByRole('button', { name: 'เพิ่มเมนู' }).locator('visible=true').click();
    await expect(page.getByText(it.name, { exact: true }).locator('visible=true').first()).toBeVisible();
  }
  await page.getByRole('button', { name: 'สร้างบิล' }).click();

  // ขั้น done → ปิด popup ด้วย "ดูบิลทั้งหมด" (อยู่หน้า /bills)
  await expect(page.getByText('สร้างบิลแล้ว ✅')).toBeVisible();
  await page.getByRole('button', { name: 'ดูบิลทั้งหมด' }).click();
}

/**
 * เปิดหน้ารายละเอียดบิลจากการ์ดในหน้า /bills (ต้องอยู่หน้า /bills แล้ว)
 * ยืนยันว่าเข้าหน้ารายละเอียดด้วยช่อง "ชื่อบิล" (มีเฉพาะหน้านี้)
 */
export async function openBill(page: Page, name: string) {
  await page.getByText(name, { exact: true }).first().click();
  await expect(page).toHaveURL(/\/bill\//);
  await expect(page.getByPlaceholder('ชื่อบิล', { exact: true })).toBeVisible();
}

/**
 * กาง "ตัวเลือกเพิ่มเติม" (หมวด · วิธีหาร · เลี้ยง · ผู้ร่วม · ค่าบริการ) ในหน้ารายละเอียด
 * บิลจาก wizard เป็น mixed+equal ไม่มีค่าขั้นสูง → หน้ารายละเอียดย่อบล็อกนี้ไว้ ต้องกางก่อนแก้
 * ถ้าบิลมีค่าขั้นสูงอยู่แล้ว หน้าจะกางเอง (ปุ่ม "แสดงตัวเลือกเพิ่มเติม" ไม่มี) → ข้ามให้
 */
export async function expandBillOptions(page: Page) {
  const btn = page.getByRole('button', { name: 'แสดงตัวเลือกเพิ่มเติม' });
  if (await btn.isVisible().catch(() => false)) await btn.click();
}

/**
 * กด "บันทึกบิล" ในหน้ารายละเอียด แล้วเลือกปลายทางจาก popup ที่เด้งขึ้น
 * ต้องเรียกหลังแก้ draft (คนจ่าย/เมนู/ค่าบริการ/หมวด/วิธีหาร/เลี้ยง) ถ้าจะให้ผลไปโผล่หน้าอื่น
 * (การแก้ในหน้ารายละเอียดเป็น draft — ไม่ persist จนกดบันทึก ดู CLAUDE.md)
 */
export async function saveBill(page: Page, dest: 'summary' | 'bills' = 'bills') {
  await page.getByRole('button', { name: 'บันทึกบิล' }).click();
  const label = dest === 'summary' ? 'ไปหน้าสรุปหารเงิน' : 'ไปหน้าบิลทั้งหมด';
  await page.getByRole('button', { name: label }).click();
}

/** เพิ่มเมนู 1 รายการในหน้ารายละเอียดบิล (ต้องอยู่หน้า /bill/<id> แล้ว) */
export async function addItem(page: Page, name: string, price: string) {
  await page.getByPlaceholder('ชื่อเมนู').locator('visible=true').fill(name);
  await page.getByPlaceholder('ราคา').locator('visible=true').fill(price);
  await page.getByRole('button', { name: 'เพิ่มเมนู' }).locator('visible=true').click();
  await expect(page.getByText(name, { exact: true }).locator('visible=true').first()).toBeVisible();
}

/**
 * เลือกคนออกเงินของบิล (ยิงด้วย aria-label เฉพาะของ chip คนจ่าย)
 * ห้ามใช้ getByText(ชื่อ) เพราะชื่อคนโผล่ทั้งใน chip คนจ่าย/ผู้ร่วมบิล/ยอดต่อคน → ชนกัน
 */
export async function pickPayer(page: Page, name: string) {
  await page.locator('#root').getByRole('button', { name: `คนออกเงิน ${name}` }).locator('visible=true').click();
}

/** เปิด/ปิดสวิตช์ "คนจ่ายเลี้ยง" ของบิล (ต้องเลือกคนจ่ายก่อน ไม่งั้นปุ่ม disabled) */
export async function toggleTreat(page: Page) {
  await page.getByRole('switch', { name: 'บิลนี้คนจ่ายเลี้ยง' }).locator('visible=true').click();
}

/**
 * ป้ายของแท็บล่าง (ค่าจาก tabBarAccessibilityLabel ใน app/_layout.tsx)
 * ปัจจุบันเหลือ 3 แท็บหลัก: หน้าหลัก, สรุป/โอน, ของฉัน (members และ bills ถูกซ่อนด้วย href: null)
 */
export const TABS = {
  home: 'หน้าหลัก',
  summary: 'สรุป/โอน ยอดต่อคนและการโอน',
  me: 'ของฉัน สรุปเฉพาะของคุณ',
} as const;

/** สลับแท็บล่าง (หรือนำทางตรงไปยัง /members, /bills ที่ซ่อนจากแถบแท็บ) */
export async function openTab(page: Page, tab: keyof typeof TABS | 'members' | 'bills') {
  if (tab === 'members' || tab === 'bills') {
    await page.goto(`/${tab}`);
    await page.waitForLoadState('networkidle');
    return;
  }
  await page.getByRole('tab', { name: TABS[tab] }).click();
}

/** ตัดหน้าจอของแท็บที่ไม่ได้เลือกออก (react-navigation ครอบด้วย aria-hidden="true") */
const NOT_HIDDEN = 'xpath=self::*[not(ancestor::*[@aria-hidden="true"])]';

/**
 * ยิงข้อความ "ที่ผู้ใช้เห็นจริงบนแท็บปัจจุบัน"
 *
 * ทำไมต้องมี: react-navigation bottom-tabs บน web ไม่ unmount หน้าจอแท็บที่เคยเปิด
 * มันแค่ครอบด้วย `aria-hidden="true"` แล้วซ่อนทางสายตา → `getByText()` ยังเจอข้อความ
 * จากแท็บก่อนหน้า (และ `isVisible()` ก็ยังเป็น true) จนชน strict mode
 * ยืนยันด้วยการรันจริง: หลังสลับ /bills → /summary คำว่า "ยังไม่มีบิล" เจอ 2 ตัว
 * (ของหน้าสรุป 1 + ของหน้าบิลที่คาอยู่ 1) — ตัวกรองนี้ทำให้เหลือ 1
 *
 * ใช้เฉพาะกรณีที่ข้อความชนข้ามแท็บ; ถ้าข้อความซ้ำในหน้าเดียวกันจริง ๆ ให้ใช้ toHaveCount()
 */
export function visibleText(page: Page, text: string | RegExp, opts?: { exact?: boolean }) {
  return page.getByText(text, opts).locator(NOT_HIDDEN);
}

/**
 * ปุ่ม toggle มา/กลับ ของสมาชิกคนหนึ่งที่หน้า /members
 * ปุ่มพวกนี้ใช้ aria-label ซ้ำกันทุกแถว ('มาถึง'/'กลับ') → ต้องจำกัดขอบเขตด้วยการ์ดที่มีชื่อคนนั้น
 * (`.last()` = การ์ด div ที่แคบสุดที่ยังมีทั้งชื่อและปุ่มนั้นอยู่)
 */
export function timeToggle(page: Page, name: string, label: string) {
  return page
    .locator('div')
    .filter({ hasText: name })
    .filter({ has: page.getByRole('checkbox', { name: label }) })
    .last()
    .getByRole('checkbox', { name: label });
}

/** ตั้งเวลามาถึงของสมาชิก (ต้องอยู่หน้า /members) */
export async function markArrived(page: Page, name: string) {
  await timeToggle(page, name, 'มาถึง').click();
  await expect(timeToggle(page, name, '✓ มาแล้ว')).toBeVisible();
}

/** ตั้งเวลากลับของสมาชิก (ต้องอยู่หน้า /members) */
export async function markLeft(page: Page, name: string) {
  await timeToggle(page, name, 'กลับ').click();
  await expect(timeToggle(page, name, '✓ กลับแล้ว')).toBeVisible();
}

/**
 * ยืนยัน popup ในแอป (แทน window.confirm เดิม) — กดปุ่มยืนยัน (default/destructive)
 * popup แสดงผ่าน <PopupHost/> ที่ mount ใน _layout; ปุ่มมี testID `popup-btn-<kind>`
 */
export async function confirmPopup(page: Page) {
  await page.getByTestId(/^popup-btn-(default|destructive)$/).click();
}

/** ยกเลิก popup ในแอป — กดปุ่ม "ยกเลิก" (cancel) */
export async function dismissPopup(page: Page) {
  await page.getByTestId('popup-btn-cancel').click();
}

/** ตั้งว่า "ฉันคือใคร" ในแท็บฉัน (ต้องมีสมาชิกชื่อนี้อยู่แล้ว) */
export async function pickMe(page: Page, name: string) {
  await page.goto('/me');
  await page.waitForLoadState('networkidle');
  await page.getByRole('button', { name: `ฉันคือ ${name}` }).click();
}
