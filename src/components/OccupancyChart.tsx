import type { DayOccupancy } from '../types'

const shortDate = (iso: string) =>
  new Date(`${iso}T00:00:00`).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })

/** Stacked bars: each column is the full capacity, split into occupied and free. */
export function OccupancyChart({ history, capacity }: { history: DayOccupancy[]; capacity: number }) {
  return (
    <figure>
      <ul className="legend">
        <li><span className="swatch occupied" /> Occupied</li>
        <li><span className="swatch free" /> Free</li>
      </ul>
      <div className="chart" aria-hidden="true">
        {history.map((day) => (
          <div className="bar-column" key={day.date}>
            <div className="bar">
              <div className="free" style={{ height: `${(day.free / capacity) * 100}%` }}>{day.free}</div>
              <div className="occupied" style={{ height: `${(day.occupied / capacity) * 100}%` }}>{day.occupied}</div>
            </div>
            <span>{day.is_today ? 'Today' : shortDate(day.date)}</span>
          </div>
        ))}
      </div>
      <details>
        <summary>Show chart data as a table</summary>
        <table>
          <thead>
            <tr><th>Date</th><th>Occupied</th><th>Free</th></tr>
          </thead>
          <tbody>
            {history.map((day) => (
              <tr key={day.date} data-testid="history-row">
                <td>{day.date}{day.is_today && ' (now)'}</td>
                <td>{day.occupied}</td>
                <td>{day.free}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </figure>
  )
}
