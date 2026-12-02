import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import RegisterActivityPage from '../pages/RegisterActivityPage'

const fetchMock = vi.fn<typeof fetch>()
const jsonResponse = (body: unknown) =>
  new Response(JSON.stringify(body), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  })

const activity = {
  id: 1,
  activityType: 'walking',
  activityDate: '2026-10-11',
  notes: null,
  intensity: 'moderate',
  createdAt: '2026-10-11T08:00:00.000Z',
}
const sleep = {
  id: 1,
  sleepDate: '2026-10-11',
  hoursSlept: 6,
  sleepType: 'night',
  createdAt: '2026-10-11T07:00:00.000Z',
}
const water = {
  id: 1,
  amountMl: 1500,
  consumedDate: '2026-10-11',
  createdAt: '2026-10-11T07:00:00.000Z',
}
const trainingGoal = {
  daysPerWeek: 4,
  completedDays: 1,
  remainingDays: 3,
  weekStart: '2026-10-05',
  weekEnd: '2026-10-11',
  updatedAt: '2026-10-11T07:00:00.000Z',
}
const sleepGoal = {
  minHours: 8,
  updatedAt: '2026-10-11T07:00:00.000Z',
  fromDate: '2026-10-05',
  toDate: '2026-10-11',
  days: [],
  latest: null,
  checked: null,
  alert: false,
}
const hydrationGoal = {
  litersPerDay: 2,
  updatedAt: '2026-10-11T07:00:00.000Z',
}

function mockStatistics(
  overrides: {
    activities?: unknown[]
    sleep?: unknown[]
    water?: unknown[]
    training?: unknown
    sleepGoal?: unknown
    hydration?: unknown
  } = {},
) {
  fetchMock.mockImplementation(async (input) => {
    const url = String(input instanceof Request ? input.url : input)
    if (url.endsWith('/api/activities'))
      return jsonResponse(overrides.activities ?? [activity])
    if (url.endsWith('/api/sleep'))
      return jsonResponse(overrides.sleep ?? [sleep])
    if (url.endsWith('/api/water'))
      return jsonResponse(overrides.water ?? [water])
    if (url.endsWith('/api/training-goal'))
      return jsonResponse(overrides.training ?? trainingGoal)
    if (url.includes('/api/sleep-goal'))
      return jsonResponse(overrides.sleepGoal ?? sleepGoal)
    if (url.endsWith('/api/hydration-goal'))
      return jsonResponse(overrides.hydration ?? hydrationGoal)
    throw new Error(`Solicitud inesperada: ${url}`)
  })
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date('2026-10-11T10:00:00Z'))
  fetchMock.mockReset()
  vi.stubGlobal('fetch', fetchMock)
  vi.stubEnv('VITE_API_BASE_URL', '')
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
  vi.useRealTimers()
})

async function openStatistics(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getByRole('button', { name: 'Estadísticas' }))
  expect(
    screen.getByRole('heading', {
      level: 1,
      name: 'Consultar estadísticas y evolución',
    }),
  ).toBeVisible()
}

describe('Estadísticas y evolución', () => {
  it('muestra un diagrama por hábito con el avance del día frente a cada objetivo', async () => {
    const user = userEvent.setup()
    mockStatistics()
    render(<RegisterActivityPage />)

    await openStatistics(user)
    expect(await screen.findByText('1 día de 4 días')).toBeVisible()
    expect(screen.getByText('6 h de 8 h')).toBeVisible()
    expect(screen.getByText('1,5 l de 2 l')).toBeVisible()
    for (const name of ['Actividad física', 'Sueño', 'Agua']) {
      expect(screen.getByRole('heading', { name })).toBeVisible()
    }
    expect(screen.getByText('25 %')).toBeVisible()
    expect(screen.getAllByText('75 %')).toHaveLength(2)
    expect(screen.queryByText('Objetivo completado')).not.toBeInTheDocument()
    expect(screen.getByText('Te faltan 3 días')).toBeVisible()
    expect(screen.getByText('Te faltan 2 h')).toBeVisible()
    expect(screen.getByText('Te falta 0,5 l')).toBeVisible()
    // La actividad mantiene su ámbito semanal; sueño y agua, el del período.
    // «Hoy» aparece en el filtro de período y en las dos tarjetas con ese ámbito.
    expect(screen.getByText('Esta semana')).toBeVisible()
    expect(screen.getAllByText('Hoy')).toHaveLength(3)
  })

  it('recalcula los tres gráficos al cambiar el período y al filtrar por hábito', async () => {
    const user = userEvent.setup()
    mockStatistics()
    render(<RegisterActivityPage />)
    await openStatistics(user)
    await screen.findByText('1 día de 4 días')

    await user.click(screen.getByRole('button', { name: 'Últimos 7 días' }))
    expect(screen.getByText('1 día de 4 días')).toBeVisible()
    expect(screen.getByText('6 h de 56 h')).toBeVisible()
    expect(screen.getByText('1,5 l de 14 l')).toBeVisible()

    const habitFilter = screen.getByRole('group', { name: 'Tipo de hábito' })
    await user.click(within(habitFilter).getByRole('button', { name: 'Agua' }))
    expect(
      within(habitFilter).getByRole('button', { name: 'Agua' }),
    ).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('heading', { name: 'Agua' })).toBeVisible()
    expect(screen.queryByText('6 h de 56 h')).not.toBeInTheDocument()
    expect(screen.queryByText('1 día de 4 días')).not.toBeInTheDocument()
  })

  it('sigue representando los incrementos y marca el objetivo completado', async () => {
    const user = userEvent.setup()
    mockStatistics({
      water: [{ ...water, amountMl: 3000 }],
      sleep: [{ ...sleep, hoursSlept: 9 }],
    })
    render(<RegisterActivityPage />)
    await openStatistics(user)

    expect(await screen.findByText('150 %')).toBeVisible()
    expect(screen.getByText('3 l de 2 l')).toBeVisible()
    expect(screen.getByText('+1 l por encima del objetivo')).toBeVisible()
    expect(screen.getByText('9 h de 8 h')).toBeVisible()
    expect(screen.getByText('+1 h por encima del objetivo')).toBeVisible()
    // La actividad sigue en 1 de 4 días: una sesión no completa el objetivo semanal.
    expect(screen.getByText('1 día de 4 días')).toBeVisible()
    expect(screen.getAllByText('Objetivo completado')).toHaveLength(2)
  })

  it('explica cuándo no hay datos suficientes en lugar de dibujar gráficos vacíos', async () => {
    const user = userEvent.setup()
    mockStatistics({ activities: [], sleep: [], water: [] })
    render(<RegisterActivityPage />)
    await openStatistics(user)

    expect(
      await screen.findByRole('heading', {
        name: 'Todavía no hay datos suficientes',
      }),
    ).toBeVisible()
    expect(
      screen.getByRole('button', { name: 'Registrar actividad' }),
    ).toBeVisible()
    expect(screen.queryByText('0 %')).not.toBeInTheDocument()
  })

  it('mantiene el avance semanal cuando hoy no hay registros y ajusta el recuento', async () => {
    const user = userEvent.setup()
    mockStatistics({
      activities: [{ ...activity, activityDate: '2026-10-05' }],
      sleep: [],
      water: [],
    })
    render(<RegisterActivityPage />)
    await openStatistics(user)

    expect(await screen.findByText('1 día de 4 días')).toBeVisible()
    expect(
      screen.queryByRole('heading', { name: 'No hay datos en este período' }),
    ).not.toBeInTheDocument()
    expect(screen.getByText('0 h de 8 h')).toBeVisible()
    expect(screen.getByText('0 l de 2 l')).toBeVisible()
    expect(
      screen.getByText('1 registro en las tarjetas visibles'),
    ).toBeVisible()
  })

  it('oculta las tarjetas cuando ningún hábito visible tiene avance', async () => {
    const user = userEvent.setup()
    mockStatistics({
      activities: [],
      sleep: [{ ...sleep, sleepDate: '2026-09-20' }],
      water: [],
    })
    render(<RegisterActivityPage />)
    await openStatistics(user)

    expect(
      await screen.findByRole('heading', {
        name: 'No hay datos en este período',
      }),
    ).toBeVisible()
    expect(screen.queryByText(/días de/)).not.toBeInTheDocument()
    expect(screen.queryByText('0 %')).not.toBeInTheDocument()
  })

  it('avisa cuando el período filtrado no tiene registros y permite ampliarlo', async () => {
    const user = userEvent.setup()
    mockStatistics({
      activities: [{ ...activity, activityDate: '2026-09-20' }],
      sleep: [{ ...sleep, sleepDate: '2026-09-20' }],
      water: [{ ...water, consumedDate: '2026-09-20' }],
    })
    render(<RegisterActivityPage />)
    await openStatistics(user)

    expect(
      await screen.findByRole('heading', {
        name: 'No hay datos en este período',
      }),
    ).toBeVisible()
    await user.click(
      screen.getByRole('button', { name: 'Ampliar a los últimos 30 días' }),
    )
    expect(
      screen.queryByRole('heading', { name: 'No hay datos en este período' }),
    ).not.toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'Últimos 30 días' }),
    ).toHaveAttribute('aria-pressed', 'true')
  })
})
