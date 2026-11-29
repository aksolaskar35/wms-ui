import { useState } from 'react'
import { api, ApiError } from '../api'
import { LoadDialog } from '../components/LoadDialog'
import { Modal } from '../components/Modal'
import { PalletDetails } from '../components/PalletDetails'
import { canOperateStock, type Location, type Pallet, type Role } from '../types'
import { usePolling } from '../usePolling'

export function MapPage({ role }: { role: Role }) {
  const { data, error, updatedAt, refresh } = usePolling<{ locations: Location[] }>('/warehouse/')
  const [selected, setSelected] = useState('')
  const [loading, setLoading] = useState(false)
  // The pallet is captured when the dialog opens, so the confirmation cannot change target.
  const [toUnload, setToUnload] = useState<Pallet | null>(null)
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null)

  if (!data) return <p className="centered">{error || 'Loading warehouse map…'}</p>

  const operator = canOperateStock(role)
  const storage = data.locations.filter((l) => !l.is_transfer)
  const freeLocations = storage.filter((l) => !l.pallet).map((l) => l.code)
  const current = storage.find((l) => l.code === selected)

  const unload = async () => {
    if (!toUnload) return
    setBusy(true)
    try {
      await api(`/pallets/${toUnload.id}/unload/`, { method: 'POST' })
      setResult({ ok: true, text: `${toUnload.pallet_number} was unloaded from ${toUnload.location} to A1 and left stock.` })
    } catch (e) {
      const text = (e as ApiError).message
      setResult({ ok: false, text: `Unload failed. ${text}` })
    }
    await refresh()
    setToUnload(null)
    setBusy(false)
  }

  return (
    <>
      <div className="toolbar">
        <h1>Warehouse map</h1>
        {operator && (
          <button
            onClick={() => {
              setResult(null)
              setLoading(true)
            }}
            disabled={freeLocations.length === 0}
          >
            {freeLocations.length === 0 ? 'Warehouse full' : 'Load'}
          </button>
        )}
      </div>

      {result && (
        <p className={`message ${result.ok ? 'success' : 'error'}`} role={result.ok ? 'status' : 'alert'}>
          {result.text}
        </p>
      )}
      {error && (
        <p className="message error" role="alert">
          Live updates failed: {error} The map below may be out of date.
        </p>
      )}

      <ul className="legend" aria-label="Legend">
        <li><span className="swatch free" /> Free (green)</li>
        <li><span className="swatch occupied" /> Occupied (red, striped)</li>
        <li><span className="swatch transfer" /> A1 transfer point</li>
      </ul>

      <div className="map-layout">
        <div>
          <div className="grid">
            {data.locations.map((location) => {
              if (location.is_transfer) {
                return (
                  <div key={location.code} className="cell transfer" data-testid="cell-A1" aria-label="A1 transfer point">
                    <strong>A1</strong>
                    <span>Transfer</span>
                  </div>
                )
              }
              const state = location.pallet ? 'occupied' : 'free'
              return (
                <button
                  key={location.code}
                  type="button"
                  className={`cell ${state}`}
                  data-testid={`cell-${location.code}`}
                  data-state={state}
                  aria-pressed={selected === location.code}
                  aria-label={`${location.code}, ${location.pallet ? `occupied by ${location.pallet.pallet_number}` : 'free'}`}
                  onClick={() => {
                    setSelected(location.code)
                    setResult(null)
                  }}
                >
                  <strong>{location.code}</strong>
                  <span>{location.pallet ? 'Occupied' : 'Free'}</span>
                  {location.pallet && <small>{location.pallet.pallet_number}</small>}
                </button>
              )
            })}
          </div>
          <p className="muted">
            {storage.length - freeLocations.length} occupied · {freeLocations.length} free
            {updatedAt && ` · updated ${updatedAt.toLocaleTimeString()}`}
          </p>
        </div>

        <aside className="panel" aria-label="Location details">
          {!current && <p className="muted">Select a storage location to see its details.</p>}
          {current && !current.pallet && (
            <>
              <h2>{current.code} is free</h2>
              <p className="muted">No pallet is stored here.</p>
              {operator && (
                <button
                  onClick={() => {
                    setResult(null)
                    setLoading(true)
                  }}
                >
                  Load to {current.code}
                </button>
              )}
            </>
          )}
          {current?.pallet && (
            <>
              <h2>Pallet at {current.code}</h2>
              <PalletDetails pallet={current.pallet} />
              {operator && (
                <button className="danger" onClick={() => setToUnload(current.pallet)}>
                  Unload
                </button>
              )}
            </>
          )}
        </aside>
      </div>

      {operator && loading && (
        <LoadDialog
          freeLocations={freeLocations}
          initialLocation={current && !current.pallet ? current.code : ''}
          onClose={() => setLoading(false)}
          onFailed={() => void refresh()}
          onLoaded={(pallet) => {
            setLoading(false)
            setSelected(pallet.location)
            setResult({ ok: true, text: `${pallet.pallet_number} was loaded to ${pallet.location}.` })
            void refresh()
          }}
        />
      )}

      {operator && toUnload && (
        <Modal title={`Unload ${toUnload.pallet_number}?`} onClose={() => !busy && setToUnload(null)}>
          <p>
            The shuttle returns this pallet from {toUnload.location} to A1 and removes it from warehouse stock.
            This cannot be undone.
          </p>
          <div className="actions">
            <button className="secondary" onClick={() => setToUnload(null)} disabled={busy}>
              Cancel
            </button>
            <button className="danger" onClick={unload} disabled={busy}>
              {busy ? 'Unloading…' : 'Confirm unload'}
            </button>
          </div>
        </Modal>
      )}
    </>
  )
}
