const { test, expect } = require('@playwright/test');

test('หน้าแรกโหลดได้ ไม่มี error และไม่ล้นจอ', async ({ page }) => {
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));

  await page.goto('/');
  await expect(page).toHaveTitle(/Battle of Talingchan/);
  await expect(page.locator('#menu')).toBeVisible();

  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth
  );
  expect(overflow, 'หน้าไม่ควรเลื่อนแนวนอน').toBeLessThanOrEqual(1);
  expect(errors).toEqual([]);
});
