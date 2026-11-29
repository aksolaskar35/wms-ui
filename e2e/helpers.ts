import { expect, type APIRequestContext, type Page } from '@playwright/test'

const API = (process.env.API_BASE_URL || 'http://127.0.0.1:8000').replace(/\/+$/, '')

export type DemoRole = 'ADMIN' | 'AUDITOR' | 'TECHNICIAN'

export function credentials(role: DemoRole) {
  const username = process.env[`EVAL_${role}_USERNAME`]
  const password = process.env[`EVAL_${role}_PASSWORD`]
  if (!username || !password) throw new Error(`Set EVAL_${role}_USERNAME and EVAL_${role}_PASSWORD.`)
  return { username, password }
}

export async function login(page: Page, username: string, password: string) {
  await page.goto('/')
  await page.getByLabel('Username').fill(username)
  await page.getByLabel('Password').fill(password)
  await page.getByRole('button', { name: 'Log in' }).click()
}

export async function loginAs(page: Page, role: DemoRole) {
  const { username, password } = credentials(role)
  await login(page, username, password)
  await expect(page.getByTestId('current-user')).toContainText(username)
}

const tokens = new Map<DemoRole, string>()

/** Calls the real API directly, for test data and for checking what was saved. */
export async function apiAs(request: APIRequestContext, role: DemoRole) {
  if (!tokens.has(role)) {
    const response = await request.post(`${API}/api/auth/login/`, { data: credentials(role) })
    expect(response.status(), `API login as ${role}`).toBe(200)
    tokens.set(role, (await response.json()).token)
  }
  const headers = { Authorization: `Token ${tokens.get(role)}` }
  return {
    get: (path: string) => request.get(`${API}/api${path}`, { headers }),
    post: (path: string, data?: object) => request.post(`${API}/api${path}`, { headers, data }),
  }
}

// A UI logout revokes the user's token, so cached API tokens must be dropped.
export const forgetTokens = () => tokens.clear()

export interface MapLocation {
  code: string
  is_transfer: boolean
  pallet: { id: number; pallet_number: string } | null
}

export async function readMap(request: APIRequestContext): Promise<MapLocation[]> {
  const response = await (await apiAs(request, 'TECHNICIAN')).get('/warehouse/')
  expect(response.status()).toBe(200)
  return (await response.json()).locations
}

export async function freeLocation(request: APIRequestContext) {
  const found = (await readMap(request)).find((l) => !l.is_transfer && !l.pallet)
  if (!found) throw new Error('The test needs at least one free storage location.')
  return found.code
}

/** Every pallet created by the tests starts with E2E-, so clean-up never touches other stock. */
export function newPallet(location: string) {
  const id = `${Date.now()}-${Math.floor(Math.random() * 10000)}`
  return { pallet_number: `E2E-${id}`, barcode: `E2EBC-${id}`, product_name: 'Test goods', quantity: 7, location }
}

export async function loadViaApi(request: APIRequestContext, location: string) {
  const data = newPallet(location)
  const response = await (await apiAs(request, 'TECHNICIAN')).post('/pallets/', data)
  expect(response.status()).toBe(201)
  return (await response.json()) as { id: number; pallet_number: string; location: string }
}

export async function removeTestPallets(request: APIRequestContext) {
  const leftovers = (await readMap(request)).flatMap((l) =>
    l.pallet?.pallet_number.startsWith('E2E-') ? [l.pallet] : [],
  )
  const technician = await apiAs(request, 'TECHNICIAN')
  for (const pallet of leftovers) await technician.post(`/pallets/${pallet.id}/unload/`)
}
