import { useId } from 'react'
import {
  Area,
  Bar,
  CartesianGrid,
  ComposedChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { formatSleepDate, formatSleepHours } from '../lib/sleepStatistics'
import type { SleepTrainingDay } from '../types/sleepTraining'
import './SleepTrainingChart.css'

type SleepTrainingChartProps = { days: SleepTrainingDay[] }

export default function SleepTrainingChart({ days }: SleepTrainingChartProps) {
  const id = useId()
  if (days.length === 0) return null

  const chartDays = days.map((day) => ({
    ...day,
    plottedHours: day.horasSueno > 0 ? day.horasSueno : null,
    trainingValue: day.entrenamiento ? 1 : 0,
  }))

  return (
    <figure className="sleep-training-chart" aria-labelledby={`${id}-title`}>
      <figcaption className="sleep-training-chart-heading">
        <h3 id={`${id}-title`}>Sueño y entrenamiento</h3>
        <span>Datos por fecha</span>
      </figcaption>
      <ul className="sleep-training-chart-legend" aria-label="Leyenda">
        <li>
          <i className="sleep-training-chart-sleep-key" aria-hidden="true" />
          Horas de sueño
        </li>
        <li>
          <i className="sleep-training-chart-training-key" aria-hidden="true" />
          Día de entrenamiento
        </li>
      </ul>
      <div
        className="sleep-training-chart-canvas"
        data-testid="sleep-training-chart"
      >
        <ResponsiveContainer width="100%" height="100%" minWidth={0}>
          <ComposedChart
            data={chartDays}
            accessibilityLayer
            aria-label="Horas de sueño y días de entrenamiento por fecha"
            aria-describedby={`${id}-help`}
            margin={{ top: 12, right: 4, bottom: 8, left: 0 }}
          >
            <CartesianGrid
              vertical={false}
              stroke="#deded5"
              strokeDasharray="3 5"
            />
            <XAxis
              dataKey="fecha"
              axisLine={{ stroke: '#c6cabd' }}
              tickLine={false}
              tick={{ fill: '#686a63', fontSize: 11 }}
              tickMargin={12}
              minTickGap={28}
              interval="preserveStartEnd"
              tickFormatter={(date: string) => formatSleepDate(date, false)}
            />
            <YAxis
              yAxisId="hours"
              domain={[0, 'auto']}
              allowDecimals
              axisLine={false}
              tickLine={false}
              width={48}
              tick={{ fill: '#686a63', fontSize: 11 }}
              tickFormatter={(hours: number) => `${formatSleepHours(hours)} h`}
            />
            <YAxis
              yAxisId="training"
              orientation="right"
              domain={[0, 1]}
              ticks={[0, 1]}
              axisLine={false}
              tickLine={false}
              width={32}
              tick={{ fill: '#686a63', fontSize: 11 }}
              tickFormatter={(value: number) => (value === 1 ? 'Sí' : 'No')}
            />
            <Tooltip
              isAnimationActive={false}
              cursor={{ fill: '#8f203509' }}
              content={({ active, label }) => {
                const day = days.find((item) => item.fecha === String(label))
                if (!active || !day) return null
                return (
                  <div className="sleep-training-chart-tooltip" role="status">
                    <p>{formatSleepDate(day.fecha)}</p>
                    <dl>
                      <div>
                        <dt>Horas de sueño</dt>
                        <dd>
                          {day.horasSueno > 0
                            ? `${formatSleepHours(day.horasSueno)} h`
                            : 'Sin registro'}
                        </dd>
                      </div>
                      <div>
                        <dt>Entrenamiento</dt>
                        <dd>{day.entrenamiento ? 'Sí' : 'No'}</dd>
                      </div>
                    </dl>
                  </div>
                )
              }}
            />
            <Area
              yAxisId="hours"
              type="linear"
              dataKey="plottedHours"
              name="Horas de sueño"
              stroke="#a71930"
              strokeWidth={2}
              fill="#a71930"
              fillOpacity={0.07}
              dot={{
                r: 3.5,
                fill: '#fffefa',
                stroke: '#a71930',
                strokeWidth: 2,
              }}
              activeDot={{
                r: 5,
                fill: '#a71930',
                stroke: '#fffefa',
                strokeWidth: 2,
              }}
              isAnimationActive={false}
              connectNulls={false}
            />
            <Bar
              yAxisId="training"
              dataKey="trainingValue"
              name="Día de entrenamiento"
              fill="#68745d"
              maxBarSize={16}
              radius={[3, 3, 0, 0]}
              isAnimationActive={false}
            />
          </ComposedChart>
        </ResponsiveContainer>
      </div>
      <ul className="sr-only" aria-label="Valores exactos por fecha">
        {days.map((day) => (
          <li
            key={day.fecha}
            data-testid="sleep-training-data-row"
            data-date={day.fecha}
            data-hours-slept={day.horasSueno}
            data-training={day.entrenamiento}
          >
            {formatSleepDate(day.fecha)}:{' '}
            {day.horasSueno > 0
              ? `${formatSleepHours(day.horasSueno)} horas de sueño`
              : 'sin registro de sueño'}
            ; entrenamiento: {day.entrenamiento ? 'sí' : 'no'}
          </li>
        ))}
      </ul>
      <p className="sleep-training-chart-help" id={`${id}-help`}>
        Las horas de sueño y los días entrenados usan escalas diferenciadas.
        Puedes recorrer los datos con las flechas del teclado.
      </p>
    </figure>
  )
}
