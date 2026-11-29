export type Role = 'admin' | 'auditor' | 'technician'

export interface User {
  id: number
  username: string
  role: Role
  is_active: boolean
}

export interface Pallet {
  id: number
  pallet_number: string
  barcode: string
  product_name: string
  quantity: number
  location: string
  loaded_at: string
  loaded_by: string
  unloaded_at: string | null
  unloaded_by: string | null
}

export interface Location {
  code: string
  is_transfer: boolean
  pallet: Pallet | null
}

export interface Shuttle {
  identifier: string
  status: string
  battery_percent: number
}

export interface DayOccupancy {
  date: string
  occupied: number
  free: number
  is_today: boolean
}

export interface Dashboard {
  capacity: number
  occupied: number
  free: number
  total_quantity: number
  time_zone: string
  history: DayOccupancy[]
  pallets: Pallet[]
  recently_unloaded: Pallet[]
}

export const canOperateStock = (role: Role) => role === 'admin' || role === 'technician'
export const canViewDashboard = (role: Role) => role === 'admin' || role === 'auditor'
export const canManageUsers = (role: Role) => role === 'admin'
