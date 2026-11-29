import { expect, test } from '@playwright/test'
import {
  apiAs, forgetTokens, freeLocation, loadViaApi, loginAs, newPallet, readMap, removeTestPallets,
} from './helpers'

test.beforeEach(() => forgetTokens())
test.afterEach(async ({ request }) => removeTestPallets(request))

test('technician loads a pallet and unloads it', async ({ page, request }) => {
  const location = await freeLocation(request)
  const pallet = newPallet(location)
  await loginAs(page, 'TECHNICIAN')

  await page.getByRole('button', { name: 'Load', exact: true }).click()
  const dialog = page.getByRole('dialog', { name: 'Load pallet' })
  await dialog.getByLabel('Pallet number').fill(pallet.pallet_number)
  await dialog.getByLabel('Barcode').fill(pallet.barcode)
  await dialog.getByLabel('Item / product name').fill(pallet.product_name)
  await dialog.getByLabel('Quantity').fill(String(pallet.quantity))
  await dialog.getByLabel('Destination storage location').selectOption(location)
  await dialog.getByRole('button', { name: 'Load pallet' }).click()

  await expect(page.getByRole('status')).toContainText(`loaded to ${location}`)
  const cell = page.getByTestId(`cell-${location}`)
  await expect(cell).toHaveAttribute('data-state', 'occupied')
  const stored = (await readMap(request)).find((l) => l.code === location)
  expect(stored?.pallet).toMatchObject({ pallet_number: pallet.pallet_number, quantity: 7 })

  await cell.click()
  await expect(page.getByRole('complementary', { name: 'Location details' })).toContainText(pallet.barcode)
  await page.getByRole('button', { name: 'Unload', exact: true }).click()
  await page.getByRole('button', { name: 'Confirm unload' }).click()

  await expect(page.getByRole('status')).toContainText('left stock')
  await expect(cell).toHaveAttribute('data-state', 'free')
  expect((await readMap(request)).find((l) => l.code === location)?.pallet).toBeNull()
})

test('a duplicate pallet number is rejected and nothing changes', async ({ page, request }) => {
  const existing = await loadViaApi(request, await freeLocation(request))
  const destination = await freeLocation(request)
  await loginAs(page, 'TECHNICIAN')

  await page.getByTestId(`cell-${destination}`).click()
  await page.getByRole('button', { name: `Load to ${destination}` }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByLabel('Pallet number').fill(existing.pallet_number)
  await dialog.getByLabel('Barcode').fill(`OTHER-${Date.now()}`)
  await dialog.getByLabel('Item / product name').fill('Duplicate attempt')
  await dialog.getByLabel('Quantity').fill('1')
  await dialog.getByRole('button', { name: 'Load pallet' }).click()

  await expect(dialog.getByRole('alert')).toContainText('already in stock')
  expect((await readMap(request)).find((l) => l.code === destination)?.pallet).toBeNull()
})

test('the API rejects A1, zero quantity and an occupied location', async ({ request }) => {
  const occupied = await loadViaApi(request, await freeLocation(request))
  const technician = await apiAs(request, 'TECHNICIAN')
  const free = await freeLocation(request)

  expect((await technician.post('/pallets/', newPallet('A1'))).status()).toBe(400)
  expect((await technician.post('/pallets/', { ...newPallet(free), quantity: 0 })).status()).toBe(400)
  expect((await technician.post('/pallets/', newPallet(occupied.location))).status()).toBe(409)
})

test("another session's changes appear within five seconds", async ({ page, request }) => {
  const location = await freeLocation(request)
  await loginAs(page, 'AUDITOR')
  const cell = page.getByTestId(`cell-${location}`)
  await expect(cell).toHaveAttribute('data-state', 'free')

  const pallet = await loadViaApi(request, location)
  await expect(cell).toHaveAttribute('data-state', 'occupied', { timeout: 5000 })

  await (await apiAs(request, 'TECHNICIAN')).post(`/pallets/${pallet.id}/unload/`)
  await expect(cell).toHaveAttribute('data-state', 'free', { timeout: 5000 })
})

test('a stale unload cannot remove a newer pallet', async ({ page, request }) => {
  const location = await freeLocation(request)
  const first = await loadViaApi(request, location)
  await loginAs(page, 'TECHNICIAN')
  await page.getByTestId(`cell-${location}`).click()
  await page.getByRole('button', { name: 'Unload', exact: true }).click()

  // Another session replaces the pallet while this confirmation is still open.
  const technician = await apiAs(request, 'TECHNICIAN')
  expect((await technician.post(`/pallets/${first.id}/unload/`)).status()).toBe(200)
  const second = await loadViaApi(request, location)

  await page.getByRole('button', { name: 'Confirm unload' }).click()
  await expect(page.getByRole('alert')).toContainText('already been unloaded')
  expect((await readMap(request)).find((l) => l.code === location)?.pallet?.id).toBe(second.id)
})
