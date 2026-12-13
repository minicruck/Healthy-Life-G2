import {
  Component,
  lazy,
  Suspense,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import { useHabitStatistics } from '../hooks/useHabitStatistics'
import { useSleepToday } from '../hooks/useSleepToday'
import {
  formatCalendarDay,
  formatPercent,
  formatUnit,
  summarizeHabitEvolution,
  summarizeHabitProgress,
  type HabitKey,
  type HabitProgress,
  type StatisticsPeriod,
} from '../lib/habitStatistics'
import { buildMonthlyHealthReport } from '../lib/monthlyHealthReport'
import HabitEvolutionSection from './HabitEvolutionSection'
import './HabitStatistics.css'

const HabitStatisticsChart = lazy(() => import('./HabitStatisticsChart'))

class StatisticsChartBoundary extends Component<
  { children: ReactNode },
  { failed: boolean }
> {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  render() {
    return this.state.failed ? (
      <p className="statistics-chart-error" role="status">
        No se ha podido cargar el gráfico. El avance sigue disponible en las
        cifras.
      </p>
    ) : (
      this.props.children
    )
  }
}

export type StatisticsSection =
  'activity' | 'sleep' | 'water' | 'training-goal' | 'sleep-goal'

type HabitStatisticsProps = {
  active: boolean
  onOpenSection: (section: StatisticsSection) => void
}

const periods: { value: StatisticsPeriod; label: string }[] = [
  { value: 'today', label: 'Hoy' },
  { value: '7', label: 'Últimos 7 días' },
  { value: '30', label: 'Últimos 30 días' },
]

const habitLabels: Record<HabitKey, string> = {
  activity: 'Actividad física',
  sleep: 'Sueño',
  water: 'Agua',
}

const habitGoalNames: Record<HabitKey, string> = {
  activity: 'entrenamiento',
  sleep: 'sueño',
  water: 'agua',
}

const habitGoalSections: Record<HabitKey, StatisticsSection> = {
  activity: 'training-goal',
  sleep: 'sleep-goal',
  water: 'water',
}

const habitFilters: { value: HabitKey | 'all'; label: string }[] = [
  { value: 'all', label: 'Todos' },
  { value: 'activity', label: 'Actividad física' },
  { value: 'sleep', label: 'Sueño' },
  { value: 'water', label: 'Agua' },
]

type HabitCardProps = {
  progress: HabitProgress
  periodLabel: string
  onOpenSection: (section: StatisticsSection) => void
}

function HabitCard({ progress, periodLabel, onOpenSection }: HabitCardProps) {
  const label = habitLabels[progress.key]
  const goal = progress.goal
  const remaining = goal === null ? 0 : Math.max(0, goal - progress.value)

  return (
    <figure className="statistics-card">
      <figcaption className="statistics-card-heading">
        <h3>{label}</h3>
        <span>{progress.scope === 'week' ? 'Esta semana' : periodLabel}</span>
      </figcaption>
      {progress.scope === 'week' && (
        <p className="statistics-card-scope">
          Cumplimiento semanal (lunes a domingo)
        </p>
      )}
      {goal === null ? (
        <div className="statistics-card-missing">
          <span className="statistics-missing-mark" aria-hidden="true">
            —
          </span>
          <p>
            Define tu objetivo de {habitGoalNames[progress.key]} para ver tu
            avance de {label.toLowerCase()}.
          </p>
          <button
            type="button"
            className="secondary-button"
            onClick={() => onOpenSection(habitGoalSections[progress.key])}
          >
            Configurar objetivo
          </button>
        </div>
      ) : (
        <>
          <div className="statistics-donut" aria-hidden="true">
            <StatisticsChartBoundary>
              <Suspense
                fallback={<span className="statistics-chart-fallback" />}
              >
                <HabitStatisticsChart progress={progress} />
              </Suspense>
            </StatisticsChartBoundary>
            <span className="statistics-donut-center">
              {progress.percent === null
                ? '—'
                : formatPercent(progress.percent)}
            </span>
          </div>
          <p className="statistics-card-values">
            {formatUnit(progress.value, progress.unit)} de{' '}
            {formatUnit(goal, progress.unit)}
          </p>
          {progress.complete ? (
            <p className="statistics-complete">
              <span aria-hidden="true">✓</span> Objetivo completado
            </p>
          ) : (
            <p className="statistics-pending">
              {remaining <= 1 ? 'Te falta' : 'Te faltan'}{' '}
              {formatUnit(remaining, progress.unit)}
            </p>
          )}
          {progress.extra > 0 && (
            <p className="statistics-extra">
              +{formatUnit(progress.extra, progress.unit)} por encima del
              objetivo
            </p>
          )}
          <p className="statistics-records">
            {progress.records === 1
              ? '1 registro'
              : `${progress.records} registros`}
          </p>
        </>
      )}
    </figure>
  )
}

export default function HabitStatistics({
  active,
  onOpenSection,
}: HabitStatisticsProps) {
  const today = useSleepToday(active)
  const [period, setPeriod] = useState<StatisticsPeriod>('today')
  const [habitFilter, setHabitFilter] = useState<HabitKey | 'all'>('all')
  const [reportMonth, setReportMonth] = useState(today.slice(0, 7))
  const [reportMessage, setReportMessage] = useState('')
  const { data, loading, error, retry } = useHabitStatistics(active)

  function exportMonthlyReport() {
    if (!data) return

    try {
      const report = buildMonthlyHealthReport(data, reportMonth)
      if (report === null) {
        setReportMessage('No hay datos disponibles para el mes seleccionado.')
        return
      }

      const file = new Blob([`\uFEFF${report}`], {
        type: 'text/csv;charset=utf-8',
      })
      const url = URL.createObjectURL(file)
      const link = document.createElement('a')
      link.href = url
      link.download = `healthy-life-${reportMonth}.csv`
      link.click()
      window.setTimeout(() => URL.revokeObjectURL(url), 1000)
      setReportMessage('Reporte mensual descargado.')
    } catch {
      setReportMessage(
        'No se ha podido generar o descargar el reporte. Inténtalo de nuevo.',
      )
    }
  }

  const summary = useMemo(
    () => (data ? summarizeHabitProgress({ ...data, today, period }) : null),
    [data, today, period],
  )
  const evolution = useMemo(
    () => (data ? summarizeHabitEvolution({ ...data, today, period }) : null),
    [data, today, period],
  )
  const periodLabel = periods.find(({ value }) => value === period)!.label
  const visible =
    summary?.habits.filter(
      (habit) => habitFilter === 'all' || habit.key === habitFilter,
    ) ?? []
  const noHistory =
    data !== null &&
    data.activities.length === 0 &&
    data.sleep.length === 0 &&
    data.water.length === 0
  // La actividad mide la semana natural, así que un período puede no tener
  // avance visible aunque su evolución histórica sí tenga registros. El estado
  // vacío solo aparece cuando ninguna tarjeta ni su evolución tienen datos.
  const visibleHasProgress = visible.some((habit) => habit.value > 0)
  const visibleEvolutionHasData =
    evolution !== null &&
    visible.some((habit) => {
      if (habit.key === 'activity') return evolution.activity.points.length > 0
      if (habit.key === 'sleep') return evolution.sleep.points.length > 0
      return evolution.water.points.length > 0
    })
  const visibleRecords = visible.reduce(
    (total, habit) => total + habit.records,
    0,
  )

  return (
    <section
      className="habit-statistics"
      aria-labelledby="habit-statistics-title"
      hidden={!active}
    >
      {active && (
        <>
          <div className="statistics-heading">
            <div>
              <h2 id="habit-statistics-title">
                Tu avance frente a tus <em>objetivos</em>
              </h2>
              <p className="statistics-intro">
                Compara lo registrado en cada hábito con la meta que has
                definido en las ventanas de objetivos.
              </p>
            </div>
          </div>

          <div className="statistics-export">
            <label htmlFor="statistics-report-month">Mes del reporte</label>
            <input
              id="statistics-report-month"
              type="month"
              value={reportMonth}
              onChange={(event) => {
                setReportMonth(event.target.value)
                setReportMessage('')
              }}
            />
            <button
              type="button"
              className="secondary-button"
              disabled={!data || loading || Boolean(error) || !reportMonth}
              onClick={exportMonthlyReport}
            >
              Exportar reporte CSV
            </button>
            <p role="status" aria-live="polite">
              {reportMessage}
            </p>
          </div>

          <div className="statistics-filters">
            <div className="statistics-filter">
              <span id="statistics-period-label">Período de consulta</span>
              <div
                className="statistics-filter-options"
                role="group"
                aria-labelledby="statistics-period-label"
              >
                {periods.map(({ value, label }) => (
                  <button
                    key={value}
                    type="button"
                    aria-pressed={period === value}
                    onClick={() => setPeriod(value)}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
            <div className="statistics-filter">
              <span id="statistics-habit-label">Tipo de hábito</span>
              <div
                className="statistics-filter-options"
                role="group"
                aria-labelledby="statistics-habit-label"
              >
                {habitFilters.map(({ value, label }) => (
                  <button
                    key={value}
                    type="button"
                    aria-pressed={habitFilter === value}
                    onClick={() => setHabitFilter(value)}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="statistics-period-note">
            <p>
              {summary
                ? `${periodLabel}: del ${formatCalendarDay(summary.fromDate)} al ${formatCalendarDay(summary.toDate)}, ambos incluidos.`
                : `${periodLabel}. Solo se cuentan los registros del período.`}
            </p>
            <p role="status" aria-live="polite" aria-atomic="true">
              {loading
                ? data
                  ? 'Actualizando estadísticas…'
                  : 'Cargando tus estadísticas…'
                : !error && summary
                  ? `${visibleRecords} ${visibleRecords === 1 ? 'registro' : 'registros'} en las tarjetas visibles`
                  : ''}
            </p>
          </div>

          {error ? (
            <div className="statistics-message statistics-error">
              <div role="alert">
                <h3>No se han podido cargar tus estadísticas</h3>
                <p>{error}</p>
              </div>
              <button
                type="button"
                className="statistics-retry"
                onClick={retry}
              >
                Reintentar consulta <span aria-hidden="true">↗</span>
              </button>
            </div>
          ) : data === null || summary === null || evolution === null ? (
            <div className="statistics-loading" aria-hidden="true">
              <span />
              <span />
              <span />
            </div>
          ) : noHistory ? (
            <div className="statistics-message statistics-empty">
              <span className="statistics-empty-mark" aria-hidden="true">
                —
              </span>
              <div>
                <h3>Todavía no hay datos suficientes</h3>
                <p>
                  Registra una actividad, un descanso o un consumo de agua para
                  empezar a comparar tu avance con tus objetivos. No se muestran
                  gráficos hasta que existan registros.
                </p>
                <div className="statistics-empty-actions">
                  <button
                    type="button"
                    className="secondary-button"
                    onClick={() => onOpenSection('activity')}
                  >
                    Registrar actividad
                  </button>
                  <button
                    type="button"
                    className="secondary-button"
                    onClick={() => onOpenSection('sleep')}
                  >
                    Registrar sueño
                  </button>
                  <button
                    type="button"
                    className="secondary-button"
                    onClick={() => onOpenSection('water')}
                  >
                    Registrar agua
                  </button>
                </div>
              </div>
            </div>
          ) : !visibleHasProgress && !visibleEvolutionHasData ? (
            <div className="statistics-message statistics-empty">
              <span className="statistics-empty-mark" aria-hidden="true">
                —
              </span>
              <div>
                <h3>No hay datos en este período</h3>
                <p>
                  Tienes registros guardados en otras fechas. Prueba con un
                  período más amplio para consultar sus gráficos.
                </p>
                <div className="statistics-empty-actions">
                  {period !== '30' && (
                    <button
                      type="button"
                      className="secondary-button"
                      onClick={() => setPeriod('30')}
                    >
                      Ampliar a los últimos 30 días
                    </button>
                  )}
                  <button
                    type="button"
                    className="secondary-button"
                    onClick={() => onOpenSection('activity')}
                  >
                    Ir a registrar un hábito
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div className="statistics-results" aria-busy={loading}>
              <div className="statistics-grid">
                {visible.map((habit) => (
                  <HabitCard
                    key={habit.key}
                    progress={habit}
                    periodLabel={periodLabel}
                    onOpenSection={onOpenSection}
                  />
                ))}
              </div>
              <p className="statistics-note">
                El objetivo de entrenamiento se mide por semanas naturales, de
                lunes a domingo, así que su tarjeta circular mantiene el
                cumplimiento semanal aunque el período sea «Hoy». El mínimo de
                sueño y la meta de agua se multiplican por los días del período.
                El anillo interior llega hasta la meta y el exterior muestra lo
                que la supera; un objetivo completado sigue creciendo si hay más
                registros.
              </p>
              <HabitEvolutionSection
                evolution={evolution}
                habitFilter={habitFilter}
                periodLabel={periodLabel}
                onOpenSleep={() => onOpenSection('sleep')}
              />
            </div>
          )}
        </>
      )}
    </section>
  )
}
