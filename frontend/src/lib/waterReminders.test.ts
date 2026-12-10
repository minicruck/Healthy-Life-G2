import { beforeEach, describe, expect, it } from 'vitest'
import {
  DEFAULT_WATER_REMINDERS,
  WATER_REMINDER_KEY,
  isWaterReminderDue,
  readWaterReminders,
  scheduleWaterReminder,
  stopWaterReminders,
  writeWaterReminders,
} from './waterReminders'

beforeEach(() => localStorage.clear())

describe('Recordatorios de agua', () => {
  it('empieza desactivado sin preferencias guardadas', () => {
    expect(readWaterReminders()).toEqual(DEFAULT_WATER_REMINDERS)
  })

  it('guarda y recupera la frecuencia y el próximo aviso', () => {
    const settings = scheduleWaterReminder(30, 1000)
    writeWaterReminders(settings)
    expect(readWaterReminders()).toEqual(settings)
    expect(settings.nextAt).toBe(1801000)
  })

  it('no envía antes del plazo y detecta un aviso pendiente', () => {
    const settings = scheduleWaterReminder(15, 1000)
    expect(isWaterReminderDue(settings, 900999)).toBe(false)
    expect(isWaterReminderDue(settings, 901000)).toBe(true)
    expect(isWaterReminderDue(settings, 5000000)).toBe(true)
  })

  it('desactivar conserva la frecuencia y cancela el plazo', () => {
    const stopped = stopWaterReminders(scheduleWaterReminder(120, 1000))
    writeWaterReminders(stopped)
    expect(readWaterReminders()).toEqual({
      enabled: false, interval: 120, nextAt: null,
    })
    expect(isWaterReminderDue(stopped, 10000000)).toBe(false)
  })

  it.each(['{', 'null', '{"enabled":true,"interval":1,"nextAt":1000}'])(
    'rechaza preferencias inválidas: %s', (raw) => {
      localStorage.setItem(WATER_REMINDER_KEY, raw)
      expect(readWaterReminders()).toEqual(DEFAULT_WATER_REMINDERS)
    },
  )
})
