import { expect, test } from '@playwright/test'
import { apiAs, credentials, forgetTokens, freeLocation, login, loginAs, newPallet } from './helpers'

test.beforeEach(() => forgetTokens())

test('a wrong password shows an error', async ({ page }) => {
  await login(page, credentials('AUDITOR').username, 'definitely-not-the-password')
  await expect(page.getByRole('alert')).toContainText('Invalid username or password')
})

test('auditor access is read-only', async ({ page, request }) => {
  await loginAs(page, 'AUDITOR')
  await expect(page.getByTestId('cell-A1')).toContainText('Transfer')
  await expect(page.getByRole('button', { name: 'Load', exact: true })).toHaveCount(0)
  await expect(page.getByRole('link', { name: 'Users' })).toHaveCount(0)

  const location = await freeLocation(request)
  const auditor = await apiAs(request, 'AUDITOR')
  expect((await auditor.post('/pallets/', newPallet(location))).status()).toBe(403)
  expect((await auditor.post('/pallets/999999/unload/')).status()).toBe(403)
  expect((await auditor.get('/users/')).status()).toBe(403)
})

test('technician cannot reach the dashboard or user administration', async ({ page, request }) => {
  await loginAs(page, 'TECHNICIAN')
  await expect(page.getByRole('link', { name: 'Dashboard' })).toHaveCount(0)
  await page.goto('/#users')
  await expect(page.getByRole('heading', { name: 'Warehouse map' })).toBeVisible()

  const technician = await apiAs(request, 'TECHNICIAN')
  expect((await technician.get('/dashboard/')).status()).toBe(403)
  expect((await technician.get('/users/')).status()).toBe(403)
})

test('dashboard shows seven days and today matches current stock', async ({ page, request }) => {
  const auditor = await apiAs(request, 'AUDITOR')
  const dashboard = await (await auditor.get('/dashboard/')).json()
  expect(dashboard.history).toHaveLength(7)
  expect(dashboard.history[6]).toMatchObject({ occupied: dashboard.occupied, free: dashboard.free, is_today: true })
  expect(dashboard.occupied + dashboard.free).toBe(24)

  await loginAs(page, 'AUDITOR')
  await page.getByRole('link', { name: 'Dashboard' }).click()
  await expect(page.getByTestId('stat-occupied')).toHaveText(String(dashboard.occupied))
  await expect(page.getByTestId('stat-free')).toHaveText(String(dashboard.free))
  await expect(page.getByTestId('history-row')).toHaveCount(7)
})

test('shuttle page shows the stored values', async ({ page, request }) => {
  const shuttle = await (await (await apiAs(request, 'TECHNICIAN')).get('/shuttle/')).json()
  await loginAs(page, 'TECHNICIAN')
  await page.getByRole('link', { name: 'Shuttle' }).click()
  await expect(page.getByTestId('shuttle-id')).toHaveText(shuttle.identifier)
  await expect(page.getByTestId('shuttle-battery')).toHaveText(`${shuttle.battery_percent}%`)
})

test('admin creates a user and removing access ends their session', async ({ page, browser, baseURL }) => {
  // Each run leaves one disabled account behind, because accounts are never deleted.
  const username = `e2e_user_${Date.now()}`
  // Random and unlike the username, so Django's password validators accept it.
  const password = `Zq!Wm#Kv-${crypto.randomUUID().slice(0, 8)}-Xj`
  await loginAs(page, 'ADMIN')
  await page.getByRole('link', { name: 'Users' }).click()
  await page.getByLabel('New username').fill(username)
  await page.getByLabel('Initial password').fill(password)
  await page.getByLabel('Role', { exact: true }).selectOption('auditor')
  await page.getByRole('button', { name: 'Create user' }).click()
  await expect(page.getByRole('status')).toContainText('created')

  const context = await browser.newContext({ baseURL })
  try {
    const other = await context.newPage()
    await login(other, username, password)
    await expect(other.getByTestId('current-user')).toContainText('auditor')

    await page.getByTestId(`user-${username}`).getByRole('button', { name: 'Remove access' }).click()
    await page.getByRole('dialog').getByRole('button', { name: 'Confirm' }).click()
    await expect(page.getByTestId(`user-${username}`)).toContainText('Access removed')

    await expect(other.getByRole('button', { name: 'Log in' })).toBeVisible({ timeout: 10000 })
    await login(other, username, password)
    await expect(other.getByRole('alert')).toContainText('Invalid username or password')
  } finally {
    await context.close()
  }
})
