import { act, cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { isCongratulationTime, isScheduleRecoveryTime } from './WeeklyCongratulations'

vi.mock('../services/trainingGoal', () => ({
  getTrainingGoal: vi.fn(),
}))
vi.mock('../services/sleepGoal', () => ({
  getSleepGoal: vi.fn(),
}))
vi.mock('../services/sleep', () => ({
  getSleepRecords: vi.fn(),
}))
vi.mock('../services/hydrationGoal', () => ({
  getHydrationGoal: vi.fn(),
}))
vi.mock('../services/water', () => ({
  getWaterToday: vi.fn(),
  listWaterEntries: vi.fn(),
}))

import WeeklyCongratulations from './WeeklyCongratulations'
import { getTrainingGoal } from '../services/trainingGoal'
import { getSleepGoal } from '../services/sleepGoal'
import { getSleepRecords } from '../services/sleep'
import { getHydrationGoal } from '../services/hydrationGoal'
import { getWaterToday, listWaterEntries } from '../services/water'

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date('2026-11-23T10:00:00.000Z'))
  localStorage.clear()
  vi.mocked(getTrainingGoal).mockResolvedValue({
    daysPerWeek: null,
    completedDays: 0,
    remainingDays: null,
    weekStart: '2026-11-23',
    weekEnd: '2026-11-29',
    updatedAt: null,
  })
  vi.mocked(getSleepGoal).mockResolvedValue({
    minHours: 8,
    updatedAt: null,
    fromDate: '2026-11-18',
    toDate: '2026-11-24',
    days: [],
    latest: null,
    checked: null,
    alert: false,
  })
  vi.mocked(getSleepRecords).mockResolvedValue([
    { id: 1, sleepDate: '2026-11-24', hoursSlept: 8, sleepType: 'night', createdAt: '2026-11-24T10:00:00Z' },
  ])
  vi.mocked(getHydrationGoal).mockResolvedValue({ litersPerDay: 2, updatedAt: null })
  vi.mocked(getWaterToday).mockResolvedValue({ date: '2026-11-24', totalMl: 2000 })
  vi.mocked(listWaterEntries).mockResolvedValue([
    { id: 1, amountMl: 2000, consumedDate: '2026-11-24', createdAt: '2026-11-24T10:00:00Z' },
  ])
})

afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

describe('WeeklyCongratulations', () => {
  it('uses the configurable Monday noon schedule', () => {
    expect(isCongratulationTime(new Date('2026-11-23T11:00:00.000Z'))).toBe(true)
    expect(isCongratulationTime(new Date('2026-11-24T11:00:00.000Z'))).toBe(false)
  })

  it('recovers missed Monday scheduling and includes Sunday', () => {
    expect(isScheduleRecoveryTime(new Date('2026-11-23T11:01:00.000Z'))).toBe(true)
    expect(isScheduleRecoveryTime(new Date('2026-11-29T11:00:00.000Z'))).toBe(true)
    expect(isScheduleRecoveryTime(new Date('2026-11-23T10:59:00.000Z'))).toBe(false)
  })

  it('reloads sleep and water goals before showing manual achievements', async () => {
    vi.setSystemTime(new Date('2026-11-29T11:00:00.000Z'))
    vi.mocked(getSleepRecords).mockResolvedValue([
      ...['2026-11-23', '2026-11-24', '2026-11-25', '2026-11-26', '2026-11-27', '2026-11-28', '2026-11-29'].map((sleepDate, index) => ({
        id: index + 1,
        sleepDate,
        hoursSlept: 8,
        sleepType: 'night' as const,
        createdAt: '2026-11-24T10:00:00Z',
      })),
    ])
    vi.mocked(listWaterEntries).mockResolvedValue([
      ...['2026-11-23', '2026-11-24', '2026-11-25', '2026-11-26', '2026-11-27', '2026-11-28', '2026-11-29'].map((consumedDate, index) => ({
        id: index + 1,
        amountMl: 2000,
        consumedDate,
        createdAt: '2026-11-24T10:00:00Z',
      })),
    ])

    const user = userEvent.setup()
    render(<WeeklyCongratulations />)

    await user.click(screen.getByRole('button', { name: 'Abrir felicitación semanal' }))

    expect(await screen.findByText(/Sueño: objetivo diario de 8 h alcanzado durante toda la semana/i)).toBeInTheDocument()
    expect(screen.getByText(/Hidratación: objetivo diario de 2 litros alcanzado durante toda la semana/i)).toBeInTheDocument()
    expect(getSleepGoal).toHaveBeenCalledTimes(1)
    expect(getSleepRecords).toHaveBeenCalledTimes(1)
    expect(getHydrationGoal).toHaveBeenCalledTimes(1)
    expect(listWaterEntries).toHaveBeenCalledTimes(1)
  })

  it('shows no achievement when the full week has not been completed', async () => {
    vi.mocked(getSleepRecords).mockResolvedValue([
      { id: 1, sleepDate: '2026-11-23', hoursSlept: 8, sleepType: 'night', createdAt: '2026-11-23T10:00:00Z' },
    ])
    vi.mocked(listWaterEntries).mockResolvedValue([
      { id: 1, amountMl: 2000, consumedDate: '2026-11-23', createdAt: '2026-11-23T10:00:00Z' },
    ])

    const user = userEvent.setup()
    render(<WeeklyCongratulations />)

    await user.click(screen.getByRole('button', { name: 'Abrir felicitación semanal' }))

    expect(await screen.findByText('Tu siguiente logro te espera')).toBeInTheDocument()
  })

  it('shows no achievement when no goal is defined', async () => {
    vi.mocked(getSleepGoal).mockResolvedValue({
      minHours: null,
      updatedAt: null,
      fromDate: '2026-11-18',
      toDate: '2026-11-24',
      days: [],
      latest: null,
      checked: null,
      alert: false,
    })
    vi.mocked(getHydrationGoal).mockResolvedValue({ litersPerDay: null, updatedAt: null })

    const user = userEvent.setup()
    render(<WeeklyCongratulations />)

    await user.click(screen.getByRole('button', { name: 'Abrir felicitación semanal' }))

    expect(await screen.findByText('Tu siguiente logro te espera')).toBeInTheDocument()
  })

  it('restores a visible pending congratulation after entering the app', () => {
    localStorage.setItem(
      'healthy-life-weekly-congratulations-pending',
      JSON.stringify(['Actividad: 3 de 3 días cumplidos']),
    )

    render(<WeeklyCongratulations />)

    expect(screen.getByRole('dialog', { name: '¡Buen trabajo, demo-user!' })).toBeVisible()
    expect(screen.getByText(/Actividad: 3 de 3 días cumplidos/i)).toBeVisible()
  })

  it('does not repeat an acknowledged meta in the same week', async () => {
    vi.mocked(getTrainingGoal).mockResolvedValue({
      daysPerWeek: 3,
      completedDays: 3,
      remainingDays: 0,
      weekStart: '2026-11-23',
      weekEnd: '2026-11-29',
      updatedAt: null,
    })

    const user = userEvent.setup()
    const { unmount } = render(<WeeklyCongratulations />)
    await user.click(screen.getByRole('button', { name: 'Abrir felicitación semanal' }))
    expect(await screen.findByText(/Actividad: 3 de 3 días cumplidos/i)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Cerrar felicitación' }))

    unmount()
    render(<WeeklyCongratulations />)
    await user.click(screen.getByRole('button', { name: 'Abrir felicitación semanal' }))

    expect(await screen.findByText('Tu siguiente logro te espera')).toBeInTheDocument()
  })

  it('evaluates the current week when a goal is achieved on Wednesday', async () => {
    vi.setSystemTime(new Date('2026-11-25T11:00:00.000Z'))
    vi.mocked(getTrainingGoal).mockResolvedValue({
      daysPerWeek: 3,
      completedDays: 3,
      remainingDays: 0,
      weekStart: '2026-11-23',
      weekEnd: '2026-11-29',
      updatedAt: null,
    })

    const user = userEvent.setup()
    render(<WeeklyCongratulations />)
    await user.click(screen.getByRole('button', { name: 'Abrir felicitación semanal' }))

    expect(await screen.findByText(/Actividad: 3 de 3 días cumplidos/i)).toBeInTheDocument()
    expect(getTrainingGoal).toHaveBeenCalledWith('2026-11-25')
  })

  it('recovers the previous completed week without repeating its goals', async () => {
    const dates = ['2026-11-16', '2026-11-17', '2026-11-18', '2026-11-19', '2026-11-20', '2026-11-21', '2026-11-22']
    vi.mocked(getSleepRecords).mockResolvedValue(dates.map((sleepDate, index) => ({
      id: index + 1, sleepDate, hoursSlept: 8, sleepType: 'night' as const, createdAt: '2026-11-24T10:00:00Z',
    })))
    vi.mocked(listWaterEntries).mockResolvedValue(dates.map((consumedDate, index) => ({
      id: index + 1, consumedDate, amountMl: 2000, createdAt: '2026-11-24T10:00:00Z',
    })))
    const user = userEvent.setup()
    const { unmount } = render(<WeeklyCongratulations />)
    await user.click(screen.getByRole('button', { name: 'Abrir felicitación semanal' }))
    expect(await screen.findByText(/Sueño: objetivo diario de 8 h alcanzado durante toda la semana/i)).toBeVisible()
    expect(screen.getByText(/Hidratación: objetivo diario de 2 litros alcanzado durante toda la semana/i)).toBeVisible()
    await user.click(screen.getByRole('button', { name: 'Cerrar felicitación' }))
    unmount()
    render(<WeeklyCongratulations />)
    await user.click(screen.getByRole('button', { name: 'Abrir felicitación semanal' }))
    expect(await screen.findByText('Tu siguiente logro te espera')).toBeVisible()
  })

  it('does not repeat automatic requests every 30 seconds after a successful check', async () => {
    vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval'] })
    vi.setSystemTime(new Date('2026-11-24T11:00:00.000Z'))
    render(<WeeklyCongratulations automaticScheduleCheck />)
    await act(async () => {})
    expect(getSleepRecords).toHaveBeenCalledTimes(1)
    await act(async () => { await vi.advanceTimersByTimeAsync(90_000) })
    expect(getSleepRecords).toHaveBeenCalledTimes(1)
    expect(getTrainingGoal).toHaveBeenCalledTimes(2)
    vi.setSystemTime(new Date('2026-11-25T11:00:00.000Z'))
    await act(async () => { await vi.advanceTimersByTimeAsync(30_000) })
    expect(getSleepRecords).toHaveBeenCalledTimes(2)
  })

  it('checks activity again when a new activity is saved on the same day', async () => {
    vi.setSystemTime(new Date('2026-11-25T11:00:00.000Z'))
    const { rerender } = render(<WeeklyCongratulations automaticScheduleCheck activityRevision={0} />)
    await act(async () => {})
    vi.mocked(getTrainingGoal).mockResolvedValue({
      daysPerWeek: 3, completedDays: 3, remainingDays: 0,
      weekStart: '2026-11-23', weekEnd: '2026-11-29', updatedAt: null,
    })
    rerender(<WeeklyCongratulations automaticScheduleCheck activityRevision={1} />)
    expect(await screen.findByText(/Actividad: 3 de 3 días cumplidos/i)).toBeVisible()
  })

  it('recovers the previous week activity using its own week key', async () => {
    vi.setSystemTime(new Date('2026-11-24T11:00:00.000Z'))
    vi.mocked(getTrainingGoal).mockImplementation(async (date) => ({
      daysPerWeek: 3, completedDays: date === '2026-11-22' ? 3 : 0,
      remainingDays: date === '2026-11-22' ? 0 : 3,
      weekStart: date === '2026-11-22' ? '2026-11-16' : '2026-11-23',
      weekEnd: date === '2026-11-22' ? '2026-11-22' : '2026-11-29', updatedAt: null,
    }))
    render(<WeeklyCongratulations automaticScheduleCheck />)
    expect(await screen.findByText(/Actividad: 3 de 3 días cumplidos/i)).toBeVisible()
    expect(JSON.parse(localStorage.getItem('healthy-life-weekly-congratulations-acknowledged')!))
      .toContain('demo-user:2026-11-16:activity')
  })
})
