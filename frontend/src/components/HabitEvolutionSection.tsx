import { Component, lazy, Suspense, type ReactNode } from 'react'
import {
  formatCalendarDay,
  formatUnit,
  type HabitEvolutionSummary,
  type HabitKey,
} from '../lib/habitStatistics'
import HabitEvolutionChart from './HabitEvolutionChart'

const SleepTrainingChart = lazy(() => import('./SleepTrainingChart'))

class EvolutionChartBoundary extends Component<
  { children: ReactNode; fallbackText: string },
  { failed: boolean }
> {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  render() {
    return this.state.failed ? (
      <p className="statistics-chart-error" role="status">
        {this.props.fallbackText}
      </p>
    ) : (
      this.props.children
    )
  }
}

type HabitEvolutionSectionProps = {
  evolution: HabitEvolutionSummary
  habitFilter: HabitKey | 'all'
  periodLabel: string
  onOpenSleep: () => void
}

export default function HabitEvolutionSection({
  evolution,
  habitFilter,
  periodLabel,
  onOpenSleep,
}: HabitEvolutionSectionProps) {
  const showActivity = habitFilter === 'all' || habitFilter === 'activity'
  const showSleep = habitFilter === 'all' || habitFilter === 'sleep'
  const showWater = habitFilter === 'all' || habitFilter === 'water'
  const showCombined = habitFilter === 'all'

  return (
    <section
      className="statistics-evolution"
      aria-labelledby="habit-evolution-title"
    >
      <div className="statistics-evolution-heading">
        <div>
          <h2 id="habit-evolution-title">
            Evolución <em>temporal</em>
          </h2>
          <p className="statistics-intro">
            Tendencia diaria de tus registros reales dentro del período
            seleccionado, incluida la actividad física.
          </p>
        </div>
        <p className="statistics-evolution-range">
          {periodLabel}: del {formatCalendarDay(evolution.fromDate)} al{' '}
          {formatCalendarDay(evolution.toDate)}
        </p>
      </div>

      <div
        className={`statistics-evolution-grid${
          habitFilter !== 'all' ? ' statistics-evolution-grid-single' : ''
        }`}
      >
        {showActivity && (
          <figure className="statistics-evolution-card statistics-evolution-card-activity">
            <figcaption className="statistics-evolution-card-head">
              <div>
                <h3>Evolución de actividad física</h3>
                <span>Días con actividad en el período</span>
              </div>
              <strong data-testid="evolution-metric-activity">
                {formatUnit(evolution.activity.activeDays, 'días')} activos
              </strong>
            </figcaption>
            <p className="statistics-evolution-submetric">
              {evolution.activity.sessions === 1
                ? '1 sesión registrada en el período'
                : `${evolution.activity.sessions} sesiones registradas en el período`}
            </p>
            {evolution.activity.points.length === 0 ? (
              <p className="statistics-evolution-empty">
                No hay actividades registradas en este período.
              </p>
            ) : (
              <EvolutionChartBoundary fallbackText="No se ha podido cargar la evolución de actividad física.">
                <HabitEvolutionChart
                  habit="activity"
                  points={evolution.activity.points}
                />
              </EvolutionChartBoundary>
            )}
          </figure>
        )}

        {showSleep && (
          <figure className="statistics-evolution-card statistics-evolution-card-sleep">
            <figcaption className="statistics-evolution-card-head">
              <div>
                <h3>Evolución del sueño</h3>
                <span>Total de horas dormidas por fecha</span>
              </div>
              <strong data-testid="evolution-metric-sleep">
                {formatUnit(evolution.sleep.totalHours, 'h')}
              </strong>
            </figcaption>
            <p className="statistics-evolution-submetric">
              {evolution.sleep.records === 1
                ? '1 descanso'
                : `${evolution.sleep.records} descansos`}{' '}
              en{' '}
              {evolution.sleep.daysWithRecords === 1
                ? '1 día con registros'
                : `${evolution.sleep.daysWithRecords} días con registros`}
            </p>
            {evolution.sleep.points.length === 0 ? (
              <p className="statistics-evolution-empty">
                No hay registros de sueño en este período.
              </p>
            ) : (
              <EvolutionChartBoundary fallbackText="No se ha podido cargar la evolución del sueño.">
                <HabitEvolutionChart
                  habit="sleep"
                  points={evolution.sleep.points}
                />
              </EvolutionChartBoundary>
            )}
          </figure>
        )}

        {showWater && (
          <figure className="statistics-evolution-card statistics-evolution-card-water">
            <figcaption className="statistics-evolution-card-head">
              <div>
                <h3>Evolución de hidratación</h3>
                <span>Cantidad de agua consumida por fecha</span>
              </div>
              <strong data-testid="evolution-metric-water">
                {formatUnit(evolution.water.totalLiters, 'l')}
              </strong>
            </figcaption>
            <p className="statistics-evolution-submetric">
              {evolution.water.records === 1
                ? '1 consumo'
                : `${evolution.water.records} consumos`}{' '}
              en{' '}
              {evolution.water.daysWithRecords === 1
                ? '1 día con registros'
                : `${evolution.water.daysWithRecords} días con registros`}
            </p>
            {evolution.water.points.length === 0 ? (
              <p className="statistics-evolution-empty">
                No hay consumos de agua registrados en este período.
              </p>
            ) : (
              <EvolutionChartBoundary fallbackText="No se ha podido cargar la evolución de hidratación.">
                <HabitEvolutionChart
                  habit="water"
                  points={evolution.water.points}
                />
              </EvolutionChartBoundary>
            )}
          </figure>
        )}
      </div>

      {showCombined && (
        <div className="statistics-evolution-combined">
          <div className="statistics-combined-head">
            <div>
              <p className="statistics-combined-title">
                Gráfica combinada (HU14)
              </p>
              <p>
                Compara tus horas de sueño y los días entrenados dentro del
                período seleccionado, reutilizando la gráfica del seguimiento de
                sueño.
              </p>
            </div>
            <button
              type="button"
              className="secondary-button"
              onClick={onOpenSleep}
            >
              Ir a horas de sueño
            </button>
          </div>
          {evolution.sleepTraining.length === 0 ? (
            <p className="statistics-evolution-empty">
              No hay registros de sueño ni de entrenamiento en este período para
              mostrar la gráfica combinada.
            </p>
          ) : (
            <EvolutionChartBoundary fallbackText="No se ha podido cargar la gráfica combinada de sueño y entrenamiento.">
              <Suspense
                fallback={
                  <p className="statistics-evolution-empty" role="status">
                    Preparando la gráfica combinada…
                  </p>
                }
              >
                <SleepTrainingChart days={evolution.sleepTraining} />
              </Suspense>
            </EvolutionChartBoundary>
          )}
        </div>
      )}
    </section>
  )
}
