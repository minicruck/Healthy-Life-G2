import { Component, lazy, Suspense, useMemo, type ReactNode } from 'react'
import { useSleepTrainingDays } from '../hooks/useSleepTrainingDays'
import {
  filterSleepTrainingDays,
  type SleepPeriod,
} from '../lib/sleepStatistics'
import './SleepTrainingSection.css'

const SleepTrainingChart = lazy(() => import('./SleepTrainingChart'))

class SleepTrainingChartBoundary extends Component<
  { children: ReactNode },
  { failed: boolean }
> {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  render() {
    return this.state.failed ? (
      <p className="sleep-training-section-error" role="alert">
        No se ha podido cargar la gráfica de sueño y entrenamiento.
      </p>
    ) : (
      this.props.children
    )
  }
}

type SleepTrainingSectionProps = {
  active: boolean
  revision: number
  period: SleepPeriod
  today: string
}

export default function SleepTrainingSection({
  active,
  revision,
  period,
  today,
}: SleepTrainingSectionProps) {
  const { days, loading, error, retry } = useSleepTrainingDays(active, revision)
  const selectedDays = useMemo(
    () => (days === null ? null : filterSleepTrainingDays(days, period, today)),
    [days, period, today],
  )

  return (
    <section
      className="sleep-training-section"
      aria-labelledby="sleep-training-section-title"
      aria-busy={loading}
    >
      <h3 id="sleep-training-section-title">Sueño y entrenamiento por fecha</h3>
      {error ? (
        <div className="sleep-training-section-error" role="alert">
          <p>{error}</p>
          <button type="button" className="sleep-retry" onClick={retry}>
            Reintentar consulta <span aria-hidden="true">↗</span>
          </button>
        </div>
      ) : selectedDays === null ? (
        <p role="status" className="sleep-training-section-empty">
          Cargando datos de sueño y entrenamiento…
        </p>
      ) : selectedDays.length === 0 ? (
        <p role="status" className="sleep-training-section-empty">
          Aún no hay datos de sueño o entrenamiento registrados para mostrar
          {days !== null && days.length > 0 ? ' en este período.' : '.'}
        </p>
      ) : (
        <SleepTrainingChartBoundary>
          <Suspense
            fallback={<p role="status">Preparando la gráfica combinada…</p>}
          >
            <SleepTrainingChart days={selectedDays} />
          </Suspense>
        </SleepTrainingChartBoundary>
      )}
    </section>
  )
}
