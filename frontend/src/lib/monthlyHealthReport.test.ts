import { describe, expect, it } from 'vitest'
import type { Activity } from '../types/activity'
import type { SleepRecord } from '../types/sleep'
import type { WaterEntry } from '../types/water'
import { buildMonthlyHealthReport } from './monthlyHealthReport'

const activities: Activity[] = [
  {
    id: 1,
    activityType: 'walking',
    activityDate: '2026-10-31',
    notes: 'Paseo, parque',
    intensity: 'moderate',
    createdAt: '2026-10-31T08:00:00.000Z',
  },
  {
    id: 2,
    activityType: 'running',
    activityDate: '2026-11-01',
    notes: null,
    intensity: 'high',
    createdAt: '2026-11-01T08:00:00.000Z',
  },
]
const sleep: SleepRecord[] = [
  {
    id: 1,
    sleepDate: '2026-10-31',
    hoursSlept: 7.5,
    sleepType: 'night',
    createdAt: '2026-10-31T08:00:00.000Z',
  },
]
const water: WaterEntry[] = [
  {
    id: 1,
    amountMl: 1500,
    consumedDate: '2026-10-31',
    createdAt: '2026-10-31T08:00:00.000Z',
  },
  {
    id: 3,
    amountMl: 25,
    consumedDate: '2026-10-31',
    createdAt: '2026-10-31T08:01:00.000Z',
  },
  {
    id: 2,
    amountMl: 2000,
    consumedDate: '2026-11-01',
    createdAt: '2026-11-01T08:00:00.000Z',
  },
]

describe('monthly health report', () => {
  it('includes only the selected month and its corresponding summary', () => {
    const report = buildMonthlyHealthReport(
      { activities, sleep, water },
      '2026-10',
    )

    expect(report).toContain('Período,octubre de 2026')
    expect(report).toContain('Sesiones de actividad,1')
    expect(report).toContain('Días con actividad,1')
    expect(report).toContain('Horas de sueño,7.5')
    expect(report).toContain('Registros de agua,2')
    expect(report).toContain('Consumo de agua (l),1.525')
    expect(report).toContain('2026-10-31,Agua,0.025 l')
    expect(report).toContain(
      '2026-10-31,Actividad física,"Caminar; intensidad: Moderada; notas: Paseo, parque"',
    )
    expect(report).not.toContain('2026-11-01')
    expect(report).not.toContain('Correr')
    expect(report).not.toContain('2 l')
  })

  it('returns no report when the selected month has no records', () => {
    expect(
      buildMonthlyHealthReport({ activities, sleep, water }, '2026-09'),
    ).toBeNull()
  })

  it('uses Sin datos for averages without monthly sleep or water entries', () => {
    const report = buildMonthlyHealthReport(
      { activities, sleep: [], water: [] },
      '2026-10',
    )

    expect(report).toContain('Promedio de sueño por registro (h),Sin datos')
    expect(report).toContain(
      'Promedio diario de agua en días registrados (l),Sin datos',
    )
  })

  it('rejects invalid month values', () => {
    expect(() =>
      buildMonthlyHealthReport({ activities, sleep, water }, '2026-13'),
    ).toThrow(RangeError)
  })
})
