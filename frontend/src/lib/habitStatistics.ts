import type { Activity } from '../types/activity'
import type { SleepRecord } from '../types/sleep'
import type { WaterEntry } from '../types/water'
import { isRealCalendarDate } from './activityValidation'
import { subtractCalendarDays } from './sleepStatistics'

export type StatisticsPeriod = 'today' | '7' | '30'
export type HabitKey = 'activity' | 'sleep' | 'water'
export type HabitUnit = 'días' | 'h' | 'l'
/** La actividad se mide por semana natural; sueño y agua, por período. */
export type HabitScope = 'week' | 'period'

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
  scope: HabitScope
  /** Días con actividad de la semana, horas o litros del período. */
  value: number
  /** Meta del hábito; null si no está definido. */
  goal: number | null
  unit: HabitUnit
  /** Registros del mismo ámbito que el avance; en actividad, sesiones. */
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
  /** Lunes de la semana natural que contiene `today`. */
  weekStart: string
  habits: HabitProgress[]
  /** Suma de registros de los tres hábitos dentro del período. */
  records: number
}

function assertCalendarDate(value: string): void {
  if (!isRealCalendarDate(value)) {
    throw new RangeError('La fecha debe ser un día real en formato YYYY-MM-DD.')
  }
}

/** Sueño y agua son metas diarias: se multiplican por los días del período. */
function periodGoal(daily: number | null, days: number): number | null {
  if (daily === null) return null
  return daily * days
}

/** Semana natural de lunes a domingo, igual que el objetivo de entrenamiento. */
export function startOfTrainingWeek(date: string): string {
  assertCalendarDate(date)
  const [year, month, day] = date.split('-').map(Number)
  // 0 es domingo; el lunes abre la semana.
  const daysAfterMonday =
    (new Date(Date.UTC(year, month - 1, day)).getUTCDay() + 6) % 7
  return subtractCalendarDays(date, daysAfterMonday)
}

function progressFor(
  key: HabitKey,
  scope: HabitScope,
  value: number,
  goal: number | null,
  unit: HabitUnit,
  records: number,
): HabitProgress {
  const complete = goal !== null && value >= goal - 1e-9
  return {
    key,
    scope,
    value,
    goal,
    unit,
    records,
    percent: goal === null || goal <= 0 ? null : (value / goal) * 100,
    complete,
    extra: goal !== null && value > goal ? value - goal : 0,
  }
}

/** Solo cuenta registros reales, sin inventar datos para días vacíos. */
export function summarizeHabitProgress(
  input: HabitProgressInput,
): HabitStatisticsSummary {
  const { today, period } = input
  assertCalendarDate(today)

  const days = periodDays(period)
  const fromDate = subtractCalendarDays(today, days - 1)
  const within = (date: string) => date >= fromDate && date <= today

  // El objetivo de entrenamiento es semanal, así que su avance también lo es:
  // nunca se convierte en una meta diaria al filtrar por «Hoy».
  const weekStart = startOfTrainingWeek(today)
  const activityWeek = input.activities.filter(
    (record) =>
      record.activityDate >= weekStart && record.activityDate <= today,
  )
  const activityDays = new Set(
    activityWeek.map((record) => record.activityDate),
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
    weekStart,
    records:
      input.activities.filter((record) => within(record.activityDate)).length +
      sleepRecords.length +
      waterRecords.length,
    habits: [
      progressFor(
        'activity',
        'week',
        activityDays,
        input.trainingDaysPerWeek,
        'días',
        activityWeek.length,
      ),
      progressFor(
        'sleep',
        'period',
        sleepHours,
        periodGoal(input.sleepMinHours, days),
        'h',
        sleepRecords.length,
      ),
      progressFor(
        'water',
        'period',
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
