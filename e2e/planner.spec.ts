import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() => localStorage.clear());
  await page.reload();
});

test('example data produces a plan with a payoff date and order', async ({ page }) => {
  await page.getByRole('button', { name: 'ลองด้วยข้อมูลตัวอย่าง' }).click();
  await expect(page.getByRole('heading', { name: '3. แผนของคุณ' })).toBeVisible();
  await expect(page.locator('.stats')).toContainText('ปลดหนี้ได้');
  await expect(page.locator('.order li')).toHaveCount(4);
  // The total paid this month equals the budget.
  await expect(page.locator('.pay tfoot td')).toHaveText('12,000');
});

test('switching to snowball changes the focus debt to the smallest balance', async ({ page }) => {
  await page.getByRole('button', { name: 'ลองด้วยข้อมูลตัวอย่าง' }).click();
  await page.getByRole('button', { name: /ก้อนเล็กก่อน/ }).click();
  await expect(page.locator('.pay tr.focus th')).toContainText('บัตรเครดิต B');
});

test('a budget below the minimums shows a warning', async ({ page }) => {
  await page.getByRole('button', { name: 'ลองด้วยข้อมูลตัวอย่าง' }).click();
  await page.locator('#budget').fill('3000');
  await expect(page.getByRole('alert')).toContainText('น้อยกว่ายอดขั้นต่ำรวม');
});

test('data stays after a reload and can be cleared', async ({ page }) => {
  await page.getByRole('button', { name: 'ลองด้วยข้อมูลตัวอย่าง' }).click();
  await page.reload();
  await expect(page.locator('.debt')).toHaveCount(4);
  page.once('dialog', (d) => d.accept());
  await page.getByRole('button', { name: 'ล้างข้อมูลทั้งหมด' }).click();
  await expect(page.locator('.debt')).toHaveCount(0);
});

test('adding a car loan with a flat rate shows the effective rate', async ({ page }) => {
  await page.getByRole('button', { name: /เพิ่มหนี้/ }).click();
  await page.getByLabel('ประเภท').selectOption('car');
  await page.getByLabel('ค่างวดต่อเดือน (บาท)').fill('9000');
  await page.getByLabel('เหลืออีกกี่งวด').fill('48');
  await expect(page.locator('.derived')).toContainText('%');
});

test('language switch to English', async ({ page }) => {
  await page.getByRole('button', { name: 'English' }).click();
  await expect(page.getByRole('heading', { name: '1. Your debts' })).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
});

test('flat-rate tool converts 3% over 72 months to about 5.6%', async ({ page }) => {
  await expect(page.locator('.tool').first()).toContainText('5.61%');
});

test('no outbound requests to other sites', async ({ page }) => {
  const hosts = new Set<string>();
  page.on('request', (r) => { if (!r.url().startsWith('data:')) hosts.add(new URL(r.url()).host); });
  await page.reload();
  await page.getByRole('button', { name: 'ลองด้วยข้อมูลตัวอย่าง' }).click();
  expect([...hosts]).toEqual(['localhost:4173']);
});

test('no accessibility violations with a plan on screen', async ({ page }) => {
  await page.getByRole('button', { name: 'ลองด้วยข้อมูลตัวอย่าง' }).click();
  await page.getByRole('button', { name: 'แสดงตารางรายเดือน' }).click();
  const results = await new AxeBuilder({ page }).analyze();
  expect(results.violations.map((v) => `${v.id}: ${v.nodes.length}`)).toEqual([]);
});

test('amounts typed with commas are read correctly and formatted', async ({ page }) => {
  await page.getByRole('button', { name: /เพิ่มหนี้/ }).click();
  const bal = page.locator('.debt').getByLabel('ยอดหนี้คงเหลือ (บาท)');
  await bal.fill('48,000');
  await page.locator('#budget').fill('10000');
  await page.locator('#budget').blur();
  await expect(page.locator('#budget')).toHaveValue('10,000');
  await expect(page.locator('.pay tbody tr').first()).toContainText('10,000');
});

test('text that is not a number is flagged, not silently used', async ({ page }) => {
  await page.locator('#budget').fill('abc');
  await expect(page.getByText('ใส่ได้เฉพาะตัวเลข')).toBeVisible();
  await expect(page.locator('#budget')).toHaveAttribute('aria-invalid', 'true');
});

test('a new debt explains what is missing, and focuses its name', async ({ page }) => {
  await page.getByRole('button', { name: /เพิ่มหนี้/ }).click();
  await expect(page.locator('.debt').getByLabel('ชื่อ', { exact: true })).toBeFocused();
  await expect(page.locator('.issues')).toContainText('ใส่ยอดหนี้คงเหลือ');
});

test('removing a debt can be undone', async ({ page }) => {
  await page.getByRole('button', { name: 'ลองด้วยข้อมูลตัวอย่าง' }).click();
  await page.getByRole('button', { name: 'ลบ บัตรเครดิต B' }).click();
  await expect(page.locator('.debt')).toHaveCount(3);
  await page.getByRole('button', { name: 'เลิกทำ' }).click();
  await expect(page.locator('.debt')).toHaveCount(4);
  await expect(page.locator('.debt').nth(1).getByLabel('ชื่อ', { exact: true })).toHaveValue('บัตรเครดิต B');
});

test('explains leftover money when only fixed loans remain', async ({ page }) => {
  await page.getByRole('button', { name: 'ลองด้วยข้อมูลตัวอย่าง' }).click();
  await expect(page.locator('.note')).toContainText('เหลือแต่หนี้ผ่อนที่โปะเพิ่มไม่ได้');
});

test('works offline after the first visit', async ({ page, context }) => {
  await page.evaluate(async () => { await navigator.serviceWorker.ready; });
  await page.reload();
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole('heading', { name: '1. หนี้ของคุณ' })).toBeVisible();
  await context.setOffline(false);
});
