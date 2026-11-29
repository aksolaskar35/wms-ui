import { useState, type FormEvent } from 'react'
import { api } from '../api'
import type { Pallet } from '../types'
import { Modal } from './Modal'

interface Props {
  freeLocations: string[]
  initialLocation: string
  onClose: () => void
  onLoaded: (pallet: Pallet) => void
  onFailed: () => void
}

export function LoadDialog({ freeLocations, initialLocation, onClose, onLoaded, onFailed }: Props) {
  const [form, setForm] = useState({
    pallet_number: '',
    barcode: '',
    product_name: '',
    quantity: '',
    location: initialLocation,
  })
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  const set = (field: keyof typeof form) => (event: { target: { value: string } }) =>
    setForm({ ...form, [field]: event.target.value })

  // The chosen location may be filled by someone else while the dialog is open.
  const taken = form.location !== '' && !freeLocations.includes(form.location)

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    setSaving(true)
    setError('')
    try {
      onLoaded(await api<Pallet>('/pallets/', { method: 'POST', body: { ...form, quantity: Number(form.quantity) } }))
    } catch (e) {
      setError((e as Error).message)
      setSaving(false)
      onFailed()
    }
  }

  return (
    <Modal title="Load pallet" onClose={() => !saving && onClose()}>
      <form onSubmit={submit}>
        <label>
          Pallet number
          <input required maxLength={32} pattern="\s*[A-Za-z0-9][A-Za-z0-9\-]*\s*" title="Letters, digits and hyphens" value={form.pallet_number} onChange={set('pallet_number')} />
        </label>
        <label>
          Barcode
          <input required minLength={4} maxLength={64} pattern="\s*[A-Za-z0-9\-]+\s*" title="At least 4 letters, digits or hyphens" value={form.barcode} onChange={set('barcode')} />
        </label>
        <label>
          Item / product name
          <input required maxLength={120} value={form.product_name} onChange={set('product_name')} />
        </label>
        <label>
          Quantity
          <input required type="number" inputMode="numeric" min={1} max={100000} step={1} value={form.quantity} onChange={set('quantity')} />
        </label>
        <label>
          Destination storage location
          <select required value={form.location} onChange={set('location')}>
            <option value="">Select a free location</option>
            {taken && <option value={form.location}>{form.location} (no longer free)</option>}
            {freeLocations.map((code) => (
              <option key={code} value={code}>
                {code}
              </option>
            ))}
          </select>
        </label>
        {taken && <p className="message error">{form.location} is no longer free. Choose another location.</p>}
        {error && (
          <p className="message error" role="alert">
            {error}
          </p>
        )}
        <div className="actions">
          <button type="button" className="secondary" onClick={onClose} disabled={saving}>
            Cancel
          </button>
          <button type="submit" disabled={saving || taken}>
            {saving ? 'Loading…' : 'Load pallet'}
          </button>
        </div>
      </form>
    </Modal>
  )
}
