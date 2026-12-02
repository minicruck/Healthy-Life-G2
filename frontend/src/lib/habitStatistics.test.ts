import { describe, expect, it } from 'vitest'
import type { Activity } from '../types/activity'
import type { SleepRecord } from '../types/sleep'
import type { WaterEntry } from '../types/water'
import {
  formatPercent,
  formatUnit,
  periodDays,
  startOfTrainingWeek,
  summarizeHabitProgress,
  type HabitProgressInput,
} from './habitStatistics'

function activity(id: number, activityDate: string): Activity {
  return {
    id,
    activityType: 'walking',
    activityDate,
    notes: null,
    intensity: 'moderate',
    createdAt: '2026-10-11T08:00:00.000Z',
  }
}

function sleep(id: number, sleepDate: string, hoursSlept: number): SleepRecord {
  return {
    id,
    sleepDate,
    hoursSlept,
    sleepType: 'night',
    createdAt: '2026-10-11T08:00:00.000Z',
  }
}

function water(id: number, consumedDate: string, amountMl: number): WaterEntry {
  return {
    id,
    amountMl,
    consumedDate,
    createdAt: '2026-10-11T08:00:00.000Z',
  }
}

function input(
  overrides: Partial<HabitProgressInput> = {},
): HabitProgressInput {
  return {
    activities: [],
    sleep: [],
    water: [],
    today: '2026-10-11',
    period: 'today',
    trainingDaysPerWeek: 4,
    sleepMinHours: 8,
    hydrationLitersPerDay: 2,
    ...overrides,
  }
}

describe('Estadísticas de hábitos frente a los objetivos', () => {
  it('compara el día con cada meta diaria y la semana con el objetivo de entrenamiento', () => {
    const summary = summarizeHabitProgress(
      input({
        activities: [activity(1, '2026-10-11'), activity(2, '2026-10-11')],
        sleep: [sleep(1, '2026-10-11', 6), sleep(2, '2026-10-11', 7)],
        water: [water(1, '2026-10-11', 1500)],
      }),
    )

    expect(summary.fromDate).toBe('2026-10-11')
    expect(summary.toDate).toBe('2026-10-11')
    expect(summary.weekStart).toBe('2026-10-05')
    expect(summary.days).toBe(1)
    expect(summary.records).toBe(5)
    expect(summary.habits).toEqual([
      {
        key: 'activity',
        scope: 'week',
        value: 1,
        goal: 4,
        unit: 'días',
        records: 2,
        percent: 25,
        complete: false,
        extra: 0,
      },
      {
        key: 'sleep',
        scope: 'period',
        value: 13,
        goal: 8,
        unit: 'h',
        records: 2,
        percent: 162.5,
        complete: true,
        extra: 5,
      },
      {
        key: 'water',
        scope: 'period',
        value: 1.5,
        goal: 2,
        unit: 'l',
        records: 1,
        percent: 75,
        complete: false,
        extra: 0,
      },
    ])
  })

  it('mantiene el objetivo semanal de actividad al cambiar de período', () => {
    const records = {
      activities: [
        activity(1, '2026-10-05'),
        activity(2, '2026-10-08'),
        activity(3, '2026-10-11'),
        activity(4, '2026-10-12'),
      ],
      sleep: [sleep(1, '2026-10-11', 6), sleep(2, '2026-10-01', 7)],
      water: [water(1, '2026-10-11', 1500), water(2, '2026-09-20', 500)],
    }

    const today = summarizeHabitProgress(input({ ...records }))
    expect(today.fromDate).toBe('2026-10-11')
    expect(today.habits[0]).toMatchObject({
      value: 3,
      goal: 4,
      percent: 75,
      complete: false,
    })

    const week = summarizeHabitProgress(input({ ...records, period: '7' }))
    expect(week.fromDate).toBe('2026-10-05')
    expect(week.records).toBe(5)
    expect(week.habits.map(({ value, goal }) => [value, goal])).toEqual([
      [3, 4],
      [6, 56],
      [1.5, 14],
    ])

    const month = summarizeHabitProgress(input({ ...records, period: '30' }))
    expect(month.fromDate).toBe('2026-09-12')
    expect(month.weekStart).toBe('2026-10-05')
    expect(month.habits.map(({ value, goal }) => [value, goal])).toEqual([
      [3, 4],
      [13, 240],
      [2, 60],
    ])
    expect(periodDays('30')).toBe(30)
  })

  it('cuenta solo los días de la semana natural para la actividad', () => {
    const summary = summarizeHabitProgress(
      input({
        activities: [
          activity(1, '2026-10-05'),
          activity(2, '2026-10-07'),
          activity(3, '2026-09-30'),
        ],
        today: '2026-10-09',
      }),
    )
    expect(summary.weekStart).toBe('2026-10-05')
    expect(summary.habits[0]).toMatchObject({
      value: 2,
      goal: 4,
      percent: 50,
      complete: false,
      records: 2,
    })
  })

  it('resta días de calendario sin desplazarse de mes ni de año', () => {
    const summary = summarizeHabitProgress(
      input({ today: '2026-03-01', period: '30' }),
    )
    expect(summary.fromDate).toBe('2026-01-31')
  })

  it('calcula el lunes de la semana natural, incluso al cambiar de año', () => {
    expect(startOfTrainingWeek('2026-10-11')).toBe('2026-10-05')
    expect(startOfTrainingWeek('2026-10-05')).toBe('2026-10-05')
    expect(startOfTrainingWeek('2026-01-01')).toBe('2025-12-29')
  })

  it('no inventa avance ni porcentaje cuando falta un objetivo', () => {
    const summary = summarizeHabitProgress(
      input({
        activities: [activity(1, '2026-10-11')],
        trainingDaysPerWeek: null,
        sleepMinHours: null,
        hydrationLitersPerDay: null,
      }),
    )
    for (const habit of summary.habits) {
      expect(habit.goal).toBeNull()
      expect(habit.percent).toBeNull()
      expect(habit.complete).toBe(false)
      expect(habit.extra).toBe(0)
    }
    expect(summary.habits[0].value).toBe(1)
  })

  it('mantiene los valores en cero sin registros y sin fabricar días', () => {
    const summary = summarizeHabitProgress(input({ period: '7' }))
    expect(summary.records).toBe(0)
    expect(summary.habits.map(({ value }) => value)).toEqual([0, 0, 0])
    expect(summary.habits.map(({ complete }) => complete)).toEqual([
      false,
      false,
      false,
    ])
  })

  it('presenta unidades en español con coma decimal', () => {
    expect(formatUnit(1, 'días')).toBe('1 día')
    expect(formatUnit(4, 'días')).toBe('4 días')
    expect(formatUnit(7.5, 'h')).toBe('7,5 h')
    expect(formatUnit(1.5, 'l')).toBe('1,5 l')
    expect(formatPercent(162.5)).toBe('162,5 %')
  })
})
