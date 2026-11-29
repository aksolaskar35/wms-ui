import type { Shuttle } from '../types'
import { usePolling } from '../usePolling'

export function ShuttlePage() {
  const { data, error } = usePolling<Shuttle>('/shuttle/')

  return (
    <>
      <h1>Shuttle status</h1>
      {error && (
        <p className="message error" role="alert">
          {error}
        </p>
      )}
      {!data && !error && <p>Loading shuttle…</p>}
      {data && (
        <section className="panel narrow">
          <dl>
            <div>
              <dt>Identifier</dt>
              <dd data-testid="shuttle-id">{data.identifier}</dd>
            </div>
            <div>
              <dt>Status</dt>
              <dd data-testid="shuttle-status" className="capitalize">{data.status}</dd>
            </div>
            <div>
              <dt>Battery</dt>
              <dd data-testid="shuttle-battery">{data.battery_percent}%</dd>
            </div>
          </dl>
          <meter min={0} max={100} low={20} high={50} optimum={100} value={data.battery_percent} aria-label="Battery level" />
          <p className="muted">These are stored values. No shuttle hardware is connected.</p>
        </section>
      )}
    </>
  )
}
