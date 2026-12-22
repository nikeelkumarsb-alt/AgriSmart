import { test, expect } from '@playwright/test';

const emulator = 'http://127.0.0.1:9099/emulator/v1/projects/demo-agrismart/oobCodes';
const password = 'TestPassword123!';
const newPassword = 'NewTestPassword456!';

async function getEmailAction(request, email, type) {
  await expect.poll(async () => {
    const response = await request.get(emulator);
    const body = await response.json();
    return body.oobCodes?.some(item => item.email === email && item.requestType === type);
  }).toBe(true);
  const response = await request.get(emulator);
  const body = await response.json();
  return body.oobCodes.find(item => item.email === email && item.requestType === type).oobLink;
}

test('register, verify, save private records, log out and reset password', async ({ page, request }, testInfo) => {
  const email = 'farmer-' + testInfo.project.name + '@example.com';
  await page.route('http://127.0.0.1:5000/api/**', async route => {
    const path = new URL(route.request().url()).pathname;
    await route.fulfill({ json: path.endsWith('/crops') ? [] : { status: 'ok' } });
  });
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Welcome back' })).toBeVisible();
  await page.getByRole('button', { name: 'Create an account' }).click();
  await page.getByLabel('Email address').fill(email);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Create account', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Verify your email' })).toBeVisible();
  const verify = await getEmailAction(request, email, 'VERIFY_EMAIL');
  expect((await request.get(verify)).ok()).toBeTruthy();
  await page.getByRole('button', { name: "I've verified my email" }).click();
  await expect(page.getByText('Grow smarter.')).toBeVisible();
  await page.getByRole('button', { name: 'My Farm', exact: true }).first().click();
  await page.getByLabel('Farmer name').fill('Test farmer ' + testInfo.project.name);
  await page.getByLabel('Village / district').fill('Test village');
  await page.getByLabel('Area (acres)').fill('2.5');
  await page.getByRole('button', { name: 'Save farm profile' }).click();
  await expect(page.getByText('Test farmer ' + testInfo.project.name, { exact: true })).toBeVisible();
  await page.getByLabel('Field or plot').fill('Test plot');
  await page.getByLabel('Entry type').selectOption('plan');
  await page.getByRole('button', { name: 'Save diary entry' }).click();
  await expect(page.getByRole('button', { name: 'Mark done' })).toBeVisible();
  await page.getByRole('button', { name: 'Mark done' }).click();
  await expect(page.getByText('Done ', { exact: false }).first()).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true);
  await page.getByRole('button', { name: 'Sign out' }).click();
  await expect(page.getByRole('heading', { name: 'Welcome back' })).toBeVisible();
  await page.getByRole('button', { name: 'Forgot password?' }).click();
  await page.getByLabel('Email address').fill(email);
  await page.getByRole('button', { name: 'Send reset link' }).click();
  await expect(page.getByRole('status')).toContainText('If an account exists');
  const reset = new URL(await getEmailAction(request, email, 'PASSWORD_RESET'));
  reset.searchParams.set('newPassword', newPassword);
  expect((await request.get(reset.toString())).ok()).toBeTruthy();
  await page.getByRole('button', { name: 'Back to sign in' }).click();
  await page.getByLabel('Email address').fill(email);
  await page.getByLabel('Password', { exact: true }).fill(newPassword);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page.getByText('Grow smarter.')).toBeVisible();
  await page.getByRole('button', { name: 'My Farm', exact: true }).first().click();
  await expect(page.getByText('Test farmer ' + testInfo.project.name, { exact: true })).toBeVisible();
});
