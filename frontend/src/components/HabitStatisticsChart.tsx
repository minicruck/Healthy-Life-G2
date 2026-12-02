import { Cell, Pie, PieChart } from 'recharts'
import type { HabitProgress } from '../lib/habitStatistics'

type HabitStatisticsChartProps = { progress: HabitProgress }

/**
 * Anillo interior: avance hasta el objetivo. Anillo exterior: lo registrado por
 * encima del objetivo, sin dejar de representar los incrementos.
 */
export default function HabitStatisticsChart({
  progress,
}: HabitStatisticsChartProps) {
  const goal = progress.goal ?? 0
  const completed = Math.min(progress.value, goal)
  const pending = Math.max(0, goal - completed)
  const extraRatio = goal <= 0 ? 0 : Math.min(1, progress.extra / goal)
  const slices = [
    { name: 'Avance', value: completed, fill: '#a71930' },
    { name: 'Pendiente', value: pending, fill: '#e5e3da' },
  ]
  const extraSlices = [
    { name: 'Por encima del objetivo', value: extraRatio, fill: '#526345' },
    { name: 'Resto', value: 1 - extraRatio, fill: 'transparent' },
  ]

  return (
    <PieChart width={200} height={200}>
      <Pie
        data={slices}
        dataKey="value"
        startAngle={90}
        endAngle={-270}
        innerRadius={62}
        outerRadius={82}
        stroke="none"
        isAnimationActive={false}
      >
        {slices.map((slice) => (
          <Cell key={slice.name} fill={slice.fill} />
        ))}
      </Pie>
      {progress.extra > 0 && (
        <Pie
          data={extraSlices}
          dataKey="value"
          startAngle={90}
          endAngle={-270}
          innerRadius={87}
          outerRadius={95}
          stroke="none"
          isAnimationActive={false}
        >
          {extraSlices.map((slice) => (
            <Cell key={slice.name} fill={slice.fill} />
          ))}
        </Pie>
      )}
    </PieChart>
  )
}
