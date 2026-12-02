import { describe, expect, it } from 'vitest'
import type { Activity } from '../types/activity'
import type { SleepRecord } from '../types/sleep'
import type { WaterEntry } from '../types/water'
import {
  formatPercent,
  formatUnit,
  periodDays,
  startOfTrainingWeek,
  summarizeHabitEvolution,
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

describe('Evolución temporal de hábitos', () => {
  it('mantiene el cumplimiento semanal en el resumen pero filtra la evolución de actividad por el período', () => {
    // Miércoles 2026-10-07; entrenamientos lunes 05 y martes 06, nada el miércoles.
    const records = {
      activities: [activity(1, '2026-10-05'), activity(2, '2026-10-06')],
      sleep: [],
      water: [],
      today: '2026-10-07',
    }

    const weeklySummary = summarizeHabitProgress(
      input({ ...records, period: 'today' }),
    )
    expect(weeklySummary.habits[0]).toMatchObject({
      key: 'activity',
      scope: 'week',
      value: 2,
      goal: 4,
    })

    const todayEvolution = summarizeHabitEvolution({
      ...records,
      period: 'today',
    })
    expect(todayEvolution.activity).toEqual({
      activeDays: 0,
      sessions: 0,
      points: [],
    })

    const sevenDaysEvolution = summarizeHabitEvolution({
      ...records,
      period: '7',
    })
    expect(sevenDaysEvolution.fromDate).toBe('2026-10-01')
    expect(sevenDaysEvolution.toDate).toBe('2026-10-07')
    expect(sevenDaysEvolution.activity.activeDays).toBe(2)
    expect(sevenDaysEvolution.activity.sessions).toBe(2)
    expect(sevenDaysEvolution.activity.points).toEqual([
      { date: '2026-10-01', activeDay: 0, sessions: 0 },
      { date: '2026-10-02', activeDay: 0, sessions: 0 },
      { date: '2026-10-03', activeDay: 0, sessions: 0 },
      { date: '2026-10-04', activeDay: 0, sessions: 0 },
      { date: '2026-10-05', activeDay: 1, sessions: 1 },
      { date: '2026-10-06', activeDay: 1, sessions: 1 },
      { date: '2026-10-07', activeDay: 0, sessions: 0 },
    ])
  })

  it('agrupa por fecha horas de sueño, agua en litros y datos combinados del período real', () => {
    const records = {
      activities: [
        activity(1, '2026-09-20'),
        activity(2, '2026-10-06'),
        activity(3, '2026-10-06'),
        activity(4, '2026-10-12'),
      ],
      sleep: [
        sleep(1, '2026-09-20', 8),
        sleep(2, '2026-10-06', 6.5),
        sleep(3, '2026-10-06', 1.5),
        sleep(4, '2026-10-11', 7),
      ],
      water: [
        water(1, '2026-09-20', 1000),
        water(2, '2026-10-11', 750),
        water(3, '2026-10-11', 500),
      ],
      today: '2026-10-11',
    }

    const week = summarizeHabitEvolution({ ...records, period: '7' })
    expect(week.activity.activeDays).toBe(1)
    expect(week.activity.sessions).toBe(2)
    expect(week.sleep).toEqual({
      totalHours: 15,
      daysWithRecords: 2,
      records: 3,
      points: [
        { date: '2026-10-06', totalHours: 8, records: 2 },
        { date: '2026-10-11', totalHours: 7, records: 1 },
      ],
    })
    expect(week.water).toEqual({
      totalLiters: 1.25,
      daysWithRecords: 1,
      records: 2,
      points: [
        { date: '2026-10-11', totalMl: 1250, totalLiters: 1.25, records: 2 },
      ],
    })
    expect(week.sleepTraining).toEqual([
      { fecha: '2026-10-06', horasSueno: 8, entrenamiento: true },
      { fecha: '2026-10-11', horasSueno: 7, entrenamiento: false },
    ])

    const month = summarizeHabitEvolution({ ...records, period: '30' })
    expect(month.activity.activeDays).toBe(2)
    expect(month.sleep.totalHours).toBe(23)
    expect(month.water.totalLiters).toBe(2.25)
    expect(month.sleepTraining).toEqual([
      { fecha: '2026-09-20', horasSueno: 8, entrenamiento: true },
      { fecha: '2026-10-06', horasSueno: 8, entrenamiento: true },
      { fecha: '2026-10-11', horasSueno: 7, entrenamiento: false },
    ])
  })
})
