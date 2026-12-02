import type { Activity } from '../types/activity'
import type { SleepRecord } from '../types/sleep'
import type { WaterEntry } from '../types/water'
import { isRealCalendarDate } from './activityValidation'
import { subtractCalendarDays } from './sleepStatistics'

export type StatisticsPeriod = 'today' | '7' | '30'
export type HabitKey = 'activity' | 'sleep' | 'water'
export type HabitUnit = 'días' | 'h' | 'l'

const PERIOD_DAYS: Record<StatisticsPeriod, number> = {
  today: 1,
  '7': 7,
  '30': 30,
}

export function periodDays(period: StatisticsPeriod): number {
  return PERIOD_DAYS[period]
}

export interface HabitProgressInput {
  activities: readonly Activity[]
  sleep: readonly SleepRecord[]
  water: readonly WaterEntry[]
  today: string
  period: StatisticsPeriod
  trainingDaysPerWeek: number | null
  sleepMinHours: number | null
  hydrationLitersPerDay: number | null
}

export interface HabitProgress {
  key: HabitKey
  /** Horas, litros o días con actividad dentro del período. */
  value: number
  /** Objetivo repartido entre los días del período; null si no está definido. */
  goal: number | null
  unit: HabitUnit
  /** Registros incluidos; en actividad, sesiones y no fechas distintas. */
  records: number
  /** Avance respecto al objetivo; con valor 0 no hay división. */
  percent: number | null
  complete: boolean
  /** Cantidad registrada por encima del objetivo. */
  extra: number
}

export interface HabitStatisticsSummary {
  fromDate: string
  toDate: string
  days: number
  habits: HabitProgress[]
  /** Suma de registros de los tres hábitos dentro del período. */
  records: number
}

function assertCalendarDate(value: string): void {
  if (!isRealCalendarDate(value)) {
    throw new RangeError('La fecha debe ser un día real en formato YYYY-MM-DD.')
  }
}

/**
 * El objetivo semanal de entrenamiento se reparte entre los días del período y
 * nunca baja de un día. Sueño y agua se multiplican por esos mismos días.
 */
function periodGoal(
  daily: number | null,
  days: number,
  weekly = false,
): number | null {
  if (daily === null) return null
  return weekly ? Math.max(1, Math.round((daily * days) / 7)) : daily * days
}

function progressFor(
  key: HabitKey,
  value: number,
  goal: number | null,
  unit: HabitUnit,
  records: number,
): HabitProgress {
  const complete = goal !== null && value >= goal - 1e-9
  return {
    key,
    value,
    goal,
    unit,
    records,
    percent: goal === null || goal <= 0 ? null : (value / goal) * 100,
    complete,
    extra: goal !== null && value > goal ? value - goal : 0,
  }
}

/** Solo cuenta los registros del período, sin inventar datos para días vacíos. */
export function summarizeHabitProgress(
  input: HabitProgressInput,
): HabitStatisticsSummary {
  const { today, period } = input
  assertCalendarDate(today)

  const days = periodDays(period)
  const fromDate = subtractCalendarDays(today, days - 1)
  const within = (date: string) => date >= fromDate && date <= today

  const activityRecords = input.activities.filter((record) =>
    within(record.activityDate),
  )
  const activityDays = new Set(
    activityRecords.map((record) => record.activityDate),
  ).size
  const sleepRecords = input.sleep.filter((record) => within(record.sleepDate))
  const sleepHours = sleepRecords.reduce(
    (total, record) => total + record.hoursSlept,
    0,
  )
  const waterRecords = input.water.filter((record) =>
    within(record.consumedDate),
  )
  const waterLiters =
    waterRecords.reduce((total, record) => total + record.amountMl, 0) / 1000

  return {
    fromDate,
    toDate: today,
    days,
    records: activityRecords.length + sleepRecords.length + waterRecords.length,
    habits: [
      progressFor(
        'activity',
        activityDays,
        periodGoal(input.trainingDaysPerWeek, days, true),
        'días',
        activityRecords.length,
      ),
      progressFor(
        'sleep',
        sleepHours,
        periodGoal(input.sleepMinHours, days),
        'h',
        sleepRecords.length,
      ),
      progressFor(
        'water',
        waterLiters,
        periodGoal(input.hydrationLitersPerDay, days),
        'l',
        waterRecords.length,
      ),
    ],
  }
}

const amountFormat = new Intl.NumberFormat('es-ES', {
  maximumFractionDigits: 2,
})

export function formatAmount(value: number): string {
  return amountFormat.format(value)
}

/** 1 → "1 día"; 3 → "3 días"; 7.5 → "7,5 h"; 2 → "2 l". */
export function formatUnit(value: number, unit: HabitUnit): string {
  if (unit === 'días') {
    return `${formatAmount(value)} ${value === 1 ? 'día' : 'días'}`
  }
  return `${formatAmount(value)} ${unit}`
}

export function formatPercent(percent: number): string {
  return `${amountFormat.format(percent)} %`
}

/** 2026-11-05 → "5/11/2026", sin conversiones de zona horaria. */
export function formatCalendarDay(date: string): string {
  const [year, month, day] = date.split('-').map(Number)
  return `${day}/${month}/${year}`
}
