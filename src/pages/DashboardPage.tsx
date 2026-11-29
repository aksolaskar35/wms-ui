import { useState } from 'react'
import { OccupancyChart } from '../components/OccupancyChart'
import { formatTime } from '../components/PalletDetails'
import type { Dashboard } from '../types'
import { usePolling } from '../usePolling'

export function DashboardPage() {
  const { data, error } = usePolling<Dashboard>('/dashboard/')
  const [search, setSearch] = useState('')

  if (!data) return <p className="centered">{error || 'Loading dashboard…'}</p>

  const query = search.trim().toLowerCase()
  const pallets = data.pallets.filter((p) =>
    [p.pallet_number, p.barcode, p.product_name, p.location].some((v) => v.toLowerCase().includes(query)),
  )
  const stats: [string, string | number, string][] = [
    ['Occupied', data.occupied, 'stat-occupied'],
    ['Free', data.free, 'stat-free'],
    ['Utilisation', `${Math.round((data.occupied / data.capacity) * 100)}%`, 'stat-utilisation'],
    ['Total units', data.total_quantity, 'stat-units'],
  ]

  return (
    <>
      <h1>Auditor dashboard</h1>
      {error && <p className="message error" role="alert">{error} Figures may be out of date.</p>}
      <div className="stats">
        {stats.map(([label, value, id]) => (
          <div className="panel" key={id}>
            <span className="muted">{label}</span>
            <strong data-testid={id}>{value}</strong>
          </div>
        ))}
      </div>

      <section className="panel">
        <h2>Past seven days</h2>
        <p className="muted">
          Each past day shows occupancy at midnight at the end of that day ({data.time_zone}). Today shows occupancy
          now. Seeded history is synthetic sample data.
        </p>
        <OccupancyChart history={data.history} capacity={data.capacity} />
      </section>

      <section className="panel">
        <h2>Pallets in stock</h2>
        <label>
          Search pallets
          <input type="search" placeholder="Number, barcode, product or location" value={search} onChange={(e) => setSearch(e.target.value)} />
        </label>
        <div className="table-scroll">
          <table>
            <thead>
              <tr><th>Location</th><th>Pallet</th><th>Product</th><th>Qty</th><th>Barcode</th><th>Loaded</th></tr>
            </thead>
            <tbody>
              {pallets.map((p) => (
                <tr key={p.id}>
                  <td>{p.location}</td><td>{p.pallet_number}</td><td>{p.product_name}</td><td>{p.quantity}</td>
                  <td>{p.barcode}</td><td>{formatTime(p.loaded_at)} · {p.loaded_by}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {pallets.length === 0 && <p className="muted">No matching pallets.</p>}
      </section>

      <section className="panel">
        <h2>Recently unloaded</h2>
        {data.recently_unloaded.length === 0 ? (
          <p className="muted">Nothing has been unloaded yet.</p>
        ) : (
          <div className="table-scroll">
            <table>
              <thead>
                <tr><th>Pallet</th><th>Product</th><th>From</th><th>Unloaded</th></tr>
              </thead>
              <tbody>
                {data.recently_unloaded.map((p) => (
                  <tr key={p.id}>
                    <td>{p.pallet_number}</td><td>{p.product_name}</td><td>{p.location}</td>
                    <td>{p.unloaded_at && formatTime(p.unloaded_at)} · {p.unloaded_by}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  )
}
