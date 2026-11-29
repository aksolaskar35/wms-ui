import type { Pallet } from '../types'

export const formatTime = (value: string) => new Date(value).toLocaleString()

export function PalletDetails({ pallet }: { pallet: Pallet }) {
  const rows: [string, string | number][] = [
    ['Pallet number', pallet.pallet_number],
    ['Barcode', pallet.barcode],
    ['Product', pallet.product_name],
    ['Quantity', pallet.quantity],
    ['Location', pallet.location],
    ['Loaded', `${formatTime(pallet.loaded_at)} by ${pallet.loaded_by}`],
  ]
  return (
    <dl>
      {rows.map(([term, value]) => (
        <div key={term}>
          <dt>{term}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  )
}
