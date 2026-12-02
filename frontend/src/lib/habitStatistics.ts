import type { Activity } from '../types/activity'
import type { SleepRecord } from '../types/sleep'
import type { SleepTrainingDay } from '../types/sleepTraining'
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

export interface HabitEvolutionInput {
  activities: readonly Activity[]
  sleep: readonly SleepRecord[]
  water: readonly WaterEntry[]
  today: string
  period: StatisticsPeriod
}

export interface ActivityEvolutionPoint {
  date: string
  /** 1 si hubo al menos una actividad en esa fecha; 0 en caso contrario. */
  activeDay: 0 | 1
  sessions: number
}

export interface SleepEvolutionPoint {
  date: string
  totalHours: number
  records: number
}

export interface WaterEvolutionPoint {
  date: string
  totalLiters: number
  totalMl: number
  records: number
}

export interface HabitEvolutionSummary {
  fromDate: string
  toDate: string
  days: number
  activity: {
    activeDays: number
    sessions: number
    points: ActivityEvolutionPoint[]
  }
  sleep: {
    totalHours: number
    daysWithRecords: number
    records: number
    points: SleepEvolutionPoint[]
  }
  water: {
    totalLiters: number
    daysWithRecords: number
    records: number
    points: WaterEvolutionPoint[]
  }
  sleepTraining: SleepTrainingDay[]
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

function roundTwoDecimals(value: number): number {
  return Math.round(value * 100) / 100
}

function summarizeActivityEvolution(
  activities: readonly Activity[],
  today: string,
  days: number,
  within: (date: string) => boolean,
): {
  activeDays: number
  sessions: number
  points: ActivityEvolutionPoint[]
  sessionsByDate: Map<string, number>
} {
  const inPeriod = activities.filter((record) => within(record.activityDate))
  const sessionsByDate = new Map<string, number>()
  for (const record of inPeriod) {
    sessionsByDate.set(
      record.activityDate,
      (sessionsByDate.get(record.activityDate) ?? 0) + 1,
    )
  }
  if (inPeriod.length === 0) {
    return { activeDays: 0, sessions: 0, points: [], sessionsByDate }
  }

  const points: ActivityEvolutionPoint[] = []
  for (let offset = days - 1; offset >= 0; offset -= 1) {
    const date = subtractCalendarDays(today, offset)
    const sessions = sessionsByDate.get(date) ?? 0
    points.push({ date, activeDay: sessions > 0 ? 1 : 0, sessions })
  }
  return {
    activeDays: sessionsByDate.size,
    sessions: inPeriod.length,
    points,
    sessionsByDate,
  }
}

function summarizeSleepEvolution(
  sleep: readonly SleepRecord[],
  within: (date: string) => boolean,
): {
  totalHours: number
  daysWithRecords: number
  records: number
  points: SleepEvolutionPoint[]
  hoursByDate: Map<string, number>
} {
  const inPeriod = sleep.filter((record) => within(record.sleepDate))
  const grouped = new Map<string, { totalHours: number; records: number }>()
  for (const record of inPeriod) {
    const current = grouped.get(record.sleepDate) ?? {
      totalHours: 0,
      records: 0,
    }
    current.totalHours += record.hoursSlept
    current.records += 1
    grouped.set(record.sleepDate, current)
  }

  const dates = Array.from(grouped.keys()).sort()
  const hoursByDate = new Map<string, number>()
  const points: SleepEvolutionPoint[] = dates.map((date) => {
    const entry = grouped.get(date)!
    const totalHours = roundTwoDecimals(entry.totalHours)
    hoursByDate.set(date, totalHours)
    return { date, totalHours, records: entry.records }
  })

  const totalHours = roundTwoDecimals(
    inPeriod.reduce((total, record) => total + record.hoursSlept, 0),
  )
  return {
    totalHours,
    daysWithRecords: points.length,
    records: inPeriod.length,
    points,
    hoursByDate,
  }
}

function summarizeWaterEvolution(
  water: readonly WaterEntry[],
  within: (date: string) => boolean,
): HabitEvolutionSummary['water'] {
  const inPeriod = water.filter((record) => within(record.consumedDate))
  const grouped = new Map<string, { totalMl: number; records: number }>()
  for (const record of inPeriod) {
    const current = grouped.get(record.consumedDate) ?? {
      totalMl: 0,
      records: 0,
    }
    current.totalMl += record.amountMl
    current.records += 1
    grouped.set(record.consumedDate, current)
  }

  const dates = Array.from(grouped.keys()).sort()
  const points: WaterEvolutionPoint[] = dates.map((date) => {
    const entry = grouped.get(date)!
    return {
      date,
      totalMl: entry.totalMl,
      totalLiters: Math.round(entry.totalMl) / 1000,
      records: entry.records,
    }
  })

  const totalMl = inPeriod.reduce((total, record) => total + record.amountMl, 0)
  return {
    totalLiters: Math.round(totalMl) / 1000,
    daysWithRecords: points.length,
    records: inPeriod.length,
    points,
  }
}

/**
 * Construye las series históricas estrictamente dentro del período seleccionado
 * (incluida la actividad física) y la serie combinada de sueño y entrenamiento.
 */
export function summarizeHabitEvolution(
  input: HabitEvolutionInput,
): HabitEvolutionSummary {
  const { today, period } = input
  assertCalendarDate(today)

  const days = periodDays(period)
  const fromDate = subtractCalendarDays(today, days - 1)
  const within = (date: string) => date >= fromDate && date <= today

  const activity = summarizeActivityEvolution(
    input.activities,
    today,
    days,
    within,
  )
  const sleep = summarizeSleepEvolution(input.sleep, within)
  const water = summarizeWaterEvolution(input.water, within)

  const combinedDates = Array.from(
    new Set([...activity.sessionsByDate.keys(), ...sleep.hoursByDate.keys()]),
  ).sort()
  const sleepTraining: SleepTrainingDay[] = combinedDates.map((date) => ({
    fecha: date,
    horasSueno: sleep.hoursByDate.get(date) ?? 0,
    entrenamiento: activity.sessionsByDate.has(date),
  }))

  return {
    fromDate,
    toDate: today,
    days,
    activity: {
      activeDays: activity.activeDays,
      sessions: activity.sessions,
      points: activity.points,
    },
    sleep: {
      totalHours: sleep.totalHours,
      daysWithRecords: sleep.daysWithRecords,
      records: sleep.records,
      points: sleep.points,
    },
    water,
    sleepTraining,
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
