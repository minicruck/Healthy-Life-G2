import {
  ACTIVITY_OPTIONS,
  INTENSITY_OPTIONS,
  type Activity,
} from '../types/activity'
import { SLEEP_TYPE_OPTIONS, type SleepRecord } from '../types/sleep'
import type { WaterEntry } from '../types/water'

export interface MonthlyHealthReportInput {
  activities: readonly Activity[]
  sleep: readonly SleepRecord[]
  water: readonly WaterEntry[]
}

function csvCell(value: string | number): string {
  const text = String(value)
  return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text
}

function reportNumber(value: number): string {
  return String(Math.round(value * 1000) / 1000)
}

function monthLabel(month: string): string {
  return new Intl.DateTimeFormat('es-ES', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(`${month}-01T00:00:00.000Z`))
}

export function buildMonthlyHealthReport(
  input: MonthlyHealthReportInput,
  month: string,
): string | null {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) {
    throw new RangeError('El mes debe tener el formato YYYY-MM.')
  }

  const prefix = `${month}-`
  const activities = input.activities.filter((item) =>
    item.activityDate.startsWith(prefix),
  )
  const sleep = input.sleep.filter((item) => item.sleepDate.startsWith(prefix))
  const water = input.water.filter((item) =>
    item.consumedDate.startsWith(prefix),
  )
  if (activities.length + sleep.length + water.length === 0) return null

  const activeDays = new Set(activities.map((item) => item.activityDate)).size
  const totalSleepHours = sleep.reduce(
    (total, item) => total + item.hoursSlept,
    0,
  )
  const totalWaterMl = water.reduce((total, item) => total + item.amountMl, 0)
  const waterDays = new Set(water.map((item) => item.consumedDate)).size

  const activityLabels = new Map(
    ACTIVITY_OPTIONS.map(({ value, label }) => [value, label]),
  )
  const intensityLabels = new Map(
    INTENSITY_OPTIONS.map(({ value, label }) => [value, label]),
  )
  const sleepTypeLabels = new Map(
    SLEEP_TYPE_OPTIONS.map(({ value, label }) => [value, label]),
  )

  const records = [
    ...activities.map((item) => ({
      date: item.activityDate,
      type: 'Actividad física',
      detail: [
        activityLabels.get(item.activityType) ?? item.activityType,
        item.intensity
          ? `intensidad: ${intensityLabels.get(item.intensity) ?? item.intensity}`
          : null,
        item.notes ? `notas: ${item.notes}` : null,
      ]
        .filter((part): part is string => part !== null)
        .join('; '),
    })),
    ...sleep.map((item) => ({
      date: item.sleepDate,
      type: 'Sueño',
      detail: `${reportNumber(item.hoursSlept)} h; tipo: ${
        item.sleepType
          ? (sleepTypeLabels.get(item.sleepType) ?? item.sleepType)
          : 'Sin especificar'
      }`,
    })),
    ...water.map((item) => ({
      date: item.consumedDate,
      type: 'Agua',
      detail: `${reportNumber(item.amountMl / 1000)} l`,
    })),
  ].sort((first, second) => first.date.localeCompare(second.date))

  const rows: (string | number)[][] = [
    ['Reporte mensual de Healthy Life'],
    ['Período', monthLabel(month)],
    [],
    ['Resumen'],
    ['Indicador', 'Valor'],
    ['Sesiones de actividad', activities.length],
    ['Días con actividad', activeDays],
    ['Registros de sueño', sleep.length],
    ['Horas de sueño', reportNumber(totalSleepHours)],
    [
      'Promedio de sueño por registro (h)',
      sleep.length ? reportNumber(totalSleepHours / sleep.length) : 'Sin datos',
    ],
    ['Registros de agua', water.length],
    ['Consumo de agua (l)', reportNumber(totalWaterMl / 1000)],
    [
      'Promedio diario de agua en días registrados (l)',
      waterDays ? reportNumber(totalWaterMl / 1000 / waterDays) : 'Sin datos',
    ],
    [],
    ['Registros detallados'],
    ['Fecha', 'Tipo', 'Detalle'],
    ...records.map(({ date, type, detail }) => [date, type, detail]),
  ]

  return rows.map((row) => row.map(csvCell).join(',')).join('\r\n')
}
