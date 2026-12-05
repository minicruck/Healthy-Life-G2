import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import {
  formatAmount,
  type ActivityEvolutionPoint,
  type HabitKey,
  type SleepEvolutionPoint,
  type WaterEvolutionPoint,
} from '../lib/habitStatistics'
import { formatSleepDate } from '../lib/sleepStatistics'

export type HabitEvolutionChartProps =
  | { habit: 'activity'; points: ActivityEvolutionPoint[] }
  | { habit: 'sleep'; points: SleepEvolutionPoint[] }
  | { habit: 'water'; points: WaterEvolutionPoint[] }

interface ChartTheme {
  seriesName: string
  ariaLabel: string
  dataKey: string
  fill: string
  cursorFill: string
  domain?: [number, number]
  ticks?: number[]
  yTickFormatter: (value: number) => string
}

const CHART_CONFIG: Record<HabitKey, ChartTheme> = {
  activity: {
    seriesName: 'Día con actividad',
    ariaLabel: 'Evolución de días con actividad física en el período',
    dataKey: 'activeDay',
    fill: '#526345',
    cursorFill: '#52634512',
    domain: [0, 1],
    ticks: [0, 1],
    yTickFormatter: (value) => (value === 1 ? 'Sí' : 'No'),
  },
  sleep: {
    seriesName: 'Horas dormidas',
    ariaLabel: 'Evolución de horas totales dormidas por fecha',
    dataKey: 'totalHours',
    fill: '#a71930',
    cursorFill: '#a7193010',
    yTickFormatter: (value) => `${formatAmount(value)} h`,
  },
  water: {
    seriesName: 'Agua consumida',
    ariaLabel: 'Evolución de cantidad de agua consumida por fecha',
    dataKey: 'totalLiters',
    fill: '#316578',
    cursorFill: '#31657812',
    yTickFormatter: (value) => `${formatAmount(value)} l`,
  },
}

type AnyEvolutionPoint =
  ActivityEvolutionPoint | SleepEvolutionPoint | WaterEvolutionPoint

function formatTooltipDetail(
  habit: HabitKey,
  point: AnyEvolutionPoint,
): { primary: string; secondary: string } {
  if (habit === 'activity') {
    const item = point as ActivityEvolutionPoint
    return {
      primary: item.activeDay === 1 ? 'Con actividad' : 'Sin actividad',
      secondary: item.sessions === 1 ? '1 sesión' : `${item.sessions} sesiones`,
    }
  }
  if (habit === 'sleep') {
    const item = point as SleepEvolutionPoint
    return {
      primary: `${formatAmount(item.totalHours)} h`,
      secondary:
        item.records === 1 ? '1 registro' : `${item.records} registros`,
    }
  }
  const item = point as WaterEvolutionPoint
  return {
    primary: `${formatAmount(item.totalLiters)} l`,
    secondary: item.records === 1 ? '1 registro' : `${item.records} registros`,
  }
}

function rowAttributes(
  habit: HabitKey,
  point: AnyEvolutionPoint,
): Record<string, string | number> {
  if (habit === 'activity') {
    const item = point as ActivityEvolutionPoint
    return {
      'data-date': item.date,
      'data-active': String(item.activeDay === 1),
      'data-sessions': item.sessions,
    }
  }
  if (habit === 'sleep') {
    const item = point as SleepEvolutionPoint
    return {
      'data-date': item.date,
      'data-hours': item.totalHours,
      'data-records': item.records,
    }
  }
  const item = point as WaterEvolutionPoint
  return {
    'data-date': item.date,
    'data-liters': item.totalLiters,
    'data-records': item.records,
  }
}

export default function HabitEvolutionChart({
  habit,
  points,
}: HabitEvolutionChartProps) {
  if (points.length === 0) return null

  const theme = CHART_CONFIG[habit]
  const showYear =
    points[0].date.slice(0, 4) !== points[points.length - 1].date.slice(0, 4)
  const byDate = new Map<string, AnyEvolutionPoint>(
    points.map((point) => [point.date, point]),
  )

  return (
    <>
      <div
        className="statistics-evolution-canvas"
        data-testid={`evolution-chart-${habit}`}
      >
        <ResponsiveContainer width="100%" height="100%" minWidth={0}>
          <BarChart
            data={points as AnyEvolutionPoint[]}
            accessibilityLayer
            aria-label={theme.ariaLabel}
            margin={{ top: 12, right: 8, bottom: 4, left: 0 }}
          >
            <CartesianGrid
              vertical={false}
              stroke="#deded5"
              strokeDasharray="3 5"
            />
            <XAxis
              dataKey="date"
              axisLine={{ stroke: '#c6cabd' }}
              tickLine={false}
              tick={{ fill: '#686a63', fontSize: 11 }}
              tickMargin={10}
              minTickGap={24}
              interval="preserveStartEnd"
              tickFormatter={(date: string) => formatSleepDate(date, showYear)}
            />
            <YAxis
              domain={theme.domain ?? [0, 'auto']}
              ticks={theme.ticks}
              allowDecimals={habit !== 'activity'}
              axisLine={false}
              tickLine={false}
              width={46}
              tick={{ fill: '#686a63', fontSize: 11 }}
              tickFormatter={theme.yTickFormatter}
            />
            <Tooltip
              isAnimationActive={false}
              cursor={{ fill: theme.cursorFill }}
              content={({ active, label }) => {
                const point = byDate.get(String(label))
                if (!active || !point) return null
                const detail = formatTooltipDetail(habit, point)
                return (
                  <div className="statistics-evolution-tooltip" role="status">
                    <p>{formatSleepDate(point.date)}</p>
                    <strong>{detail.primary}</strong>
                    <span>{detail.secondary}</span>
                  </div>
                )
              }}
            />
            <Bar
              dataKey={theme.dataKey}
              name={theme.seriesName}
              fill={theme.fill}
              maxBarSize={36}
              radius={[3, 3, 0, 0]}
              isAnimationActive={false}
            />
          </BarChart>
        </ResponsiveContainer>
      </div>
      <ul className="sr-only" aria-label={`${theme.seriesName} por fecha`}>
        {points.map((point) => {
          const detail = formatTooltipDetail(habit, point)
          return (
            <li
              key={point.date}
              data-testid={`evolution-row-${habit}`}
              {...rowAttributes(habit, point)}
            >
              {formatSleepDate(point.date)}: {detail.primary} (
              {detail.secondary})
            </li>
          )
        })}
      </ul>
    </>
  )
}
