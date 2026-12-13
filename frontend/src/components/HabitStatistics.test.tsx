import { fireEvent, render, screen, within } from '@testing-library/react'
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
  vi.stubGlobal(
    'ResizeObserver',
    class {
      constructor(private callback: ResizeObserverCallback) {}
      observe(target: Element) {
        this.callback(
          [
            {
              target,
              contentRect: { width: 640, height: 240 },
            } as ResizeObserverEntry,
          ],
          this as unknown as ResizeObserver,
        )
      }
      unobserve() {}
      disconnect() {}
    },
  )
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
  it('descarga un CSV para el mes seleccionado', async () => {
    const user = userEvent.setup()
    mockStatistics()
    render(<RegisterActivityPage />)

    await openStatistics(user)
    await screen.findByText('1 día de 4 días')

    const createObjectURL = vi.fn(() => 'blob:monthly-report')
    const originalCreateObjectURL = Object.getOwnPropertyDescriptor(
      URL,
      'createObjectURL',
    )
    Object.defineProperty(URL, 'createObjectURL', {
      configurable: true,
      value: createObjectURL,
    })
    let downloadName = ''
    const click = vi
      .spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(function (this: HTMLAnchorElement) {
        downloadName = this.download
      })

    try {
      await user.click(
        screen.getByRole('button', { name: 'Exportar reporte CSV' }),
      )
      expect(createObjectURL).toHaveBeenCalledOnce()
      expect(downloadName).toBe('healthy-life-2026-10.csv')
      expect(screen.getByText('Reporte mensual descargado.')).toBeVisible()
    } finally {
      click.mockRestore()
      if (originalCreateObjectURL) {
        Object.defineProperty(URL, 'createObjectURL', originalCreateObjectURL)
      } else {
        Reflect.deleteProperty(URL, 'createObjectURL')
      }
    }
  })

  it('avisa cuando el mes seleccionado no tiene registros', async () => {
    const user = userEvent.setup()
    mockStatistics()
    render(<RegisterActivityPage />)

    await openStatistics(user)
    await screen.findByText('1 día de 4 días')
    fireEvent.change(screen.getByLabelText('Mes del reporte'), {
      target: { value: '2026-09' },
    })
    await user.click(
      screen.getByRole('button', { name: 'Exportar reporte CSV' }),
    )

    expect(
      screen.getByText('No hay datos disponibles para el mes seleccionado.'),
    ).toBeVisible()
  })

  it('informa si falla la creación o descarga del archivo', async () => {
    const user = userEvent.setup()
    mockStatistics()
    render(<RegisterActivityPage />)

    await openStatistics(user)
    await screen.findByText('1 día de 4 días')

    const originalCreateObjectURL = Object.getOwnPropertyDescriptor(
      URL,
      'createObjectURL',
    )
    Object.defineProperty(URL, 'createObjectURL', {
      configurable: true,
      value: () => {
        throw new Error('Blob URL unavailable')
      },
    })

    try {
      await user.click(
        screen.getByRole('button', { name: 'Exportar reporte CSV' }),
      )
      expect(
        screen.getByText(
          'No se ha podido generar o descargar el reporte. Inténtalo de nuevo.',
        ),
      ).toBeVisible()
    } finally {
      if (originalCreateObjectURL) {
        Object.defineProperty(URL, 'createObjectURL', originalCreateObjectURL)
      } else {
        Reflect.deleteProperty(URL, 'createObjectURL')
      }
    }
  })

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

  it('muestra la evolución cuando el período no tiene avance pero el histórico sí', async () => {
    const user = userEvent.setup()
    // Actividad la semana pasada y nada esta semana: el cumplimiento semanal
    // está a 0, pero la evolución de los últimos 30 días tiene registros.
    mockStatistics({
      activities: [{ ...activity, activityDate: '2026-09-21' }],
      sleep: [],
      water: [],
    })
    render(<RegisterActivityPage />)
    await openStatistics(user)

    expect(
      await screen.findByRole('heading', {
        name: 'No hay datos en este período',
      }),
    ).toBeVisible()

    await user.click(screen.getByRole('button', { name: 'Últimos 30 días' }))
    expect(
      screen.queryByRole('heading', { name: 'No hay datos en este período' }),
    ).not.toBeInTheDocument()
    expect(screen.getByTestId('evolution-chart-activity')).toBeVisible()
    expect(screen.getByTestId('evolution-metric-activity')).toHaveTextContent(
      '1 día activos',
    )
    // La tarjeta sigue comparando la semana natural, no el período.
    expect(screen.getByText('0 días de 4 días')).toBeVisible()
    expect(
      screen.getByText('0 registros en las tarjetas visibles'),
    ).toBeVisible()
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

  it('muestra la evolución temporal de los tres hábitos y la gráfica combinada de HU14 con datos reales', async () => {
    const user = userEvent.setup()
    mockStatistics({
      activities: [
        { ...activity, id: 1, activityDate: '2026-10-09' },
        { ...activity, id: 2, activityDate: '2026-10-11' },
      ],
      sleep: [
        { ...sleep, id: 1, sleepDate: '2026-10-09', hoursSlept: 7 },
        { ...sleep, id: 2, sleepDate: '2026-10-11', hoursSlept: 6 },
      ],
      water: [
        { ...water, id: 1, consumedDate: '2026-10-09', amountMl: 2000 },
        { ...water, id: 2, consumedDate: '2026-10-11', amountMl: 1500 },
      ],
    })
    render(<RegisterActivityPage />)
    await openStatistics(user)

    expect(
      await screen.findByRole('heading', { name: /Evolución temporal/i }),
    ).toBeVisible()
    expect(screen.getByTestId('evolution-chart-activity')).toBeVisible()
    expect(screen.getByTestId('evolution-chart-sleep')).toBeVisible()
    expect(screen.getByTestId('evolution-chart-water')).toBeVisible()
    await vi.dynamicImportSettled()
    expect(await screen.findByTestId('sleep-training-chart')).toBeVisible()

    expect(
      screen
        .getAllByTestId('evolution-row-sleep')
        .map((row) => [
          row.getAttribute('data-date'),
          row.getAttribute('data-hours'),
        ]),
    ).toEqual([['2026-10-11', '6']])
    expect(
      screen
        .getAllByTestId('evolution-row-water')
        .map((row) => [
          row.getAttribute('data-date'),
          row.getAttribute('data-liters'),
        ]),
    ).toEqual([['2026-10-11', '1.5']])
    expect(
      screen
        .getAllByTestId('sleep-training-data-row')
        .map((row) => [
          row.getAttribute('data-date'),
          row.getAttribute('data-hours-slept'),
          row.getAttribute('data-training'),
        ]),
    ).toEqual([['2026-10-11', '6', 'true']])
  })

  it('conserva el cumplimiento semanal circular pero filtra la evolución de actividad según el período', async () => {
    // Miércoles 2026-10-07; entrenó lunes 05 y martes 06, pero hoy no entrenó.
    vi.setSystemTime(new Date('2026-10-07T10:00:00Z'))
    const user = userEvent.setup()
    mockStatistics({
      activities: [
        { ...activity, id: 1, activityDate: '2026-10-05' },
        { ...activity, id: 2, activityDate: '2026-10-06' },
      ],
      sleep: [{ ...sleep, id: 1, sleepDate: '2026-10-07', hoursSlept: 7.5 }],
      water: [],
    })
    render(<RegisterActivityPage />)
    await openStatistics(user)

    expect(await screen.findByText('2 días de 4 días')).toBeVisible()
    expect(
      screen.getByText('Cumplimiento semanal (lunes a domingo)'),
    ).toBeVisible()
    expect(screen.getByTestId('evolution-metric-activity')).toHaveTextContent(
      '0 días activos',
    )
    expect(
      screen.getByText('No hay actividades registradas en este período.'),
    ).toBeVisible()
    expect(
      screen.queryByTestId('evolution-chart-activity'),
    ).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Últimos 7 días' }))
    expect(screen.getByTestId('evolution-metric-activity')).toHaveTextContent(
      '2 días activos',
    )
    expect(screen.getByTestId('evolution-chart-activity')).toBeVisible()
    expect(
      screen
        .getAllByTestId('evolution-row-activity')
        .filter((row) => row.getAttribute('data-active') === 'true')
        .map((row) => row.getAttribute('data-date')),
    ).toEqual(['2026-10-05', '2026-10-06'])
  })

  it('actualiza las gráficas de evolución al cambiar período y tipo de hábito usando registros reales', async () => {
    const user = userEvent.setup()
    mockStatistics({
      activities: [
        { ...activity, id: 1, activityDate: '2026-09-21' },
        { ...activity, id: 2, activityDate: '2026-10-06' },
        { ...activity, id: 3, activityDate: '2026-10-11' },
      ],
      sleep: [
        { ...sleep, id: 1, sleepDate: '2026-09-21', hoursSlept: 8 },
        { ...sleep, id: 2, sleepDate: '2026-10-06', hoursSlept: 6.5 },
        { ...sleep, id: 3, sleepDate: '2026-10-11', hoursSlept: 7 },
      ],
      water: [
        { ...water, id: 1, consumedDate: '2026-09-21', amountMl: 1000 },
        { ...water, id: 2, consumedDate: '2026-10-06', amountMl: 1500 },
        { ...water, id: 3, consumedDate: '2026-10-11', amountMl: 2000 },
      ],
    })
    render(<RegisterActivityPage />)
    await openStatistics(user)
    await screen.findByTestId('evolution-chart-sleep')

    // Período Hoy: solo registros de 2026-10-11
    expect(screen.getByTestId('evolution-metric-sleep')).toHaveTextContent(
      '7 h',
    )
    expect(screen.getByTestId('evolution-metric-water')).toHaveTextContent(
      '2 l',
    )

    // Cambiar a Últimos 7 días: incluye 2026-10-06 y 2026-10-11
    await user.click(screen.getByRole('button', { name: 'Últimos 7 días' }))
    expect(screen.getByTestId('evolution-metric-sleep')).toHaveTextContent(
      '13,5 h',
    )
    expect(screen.getByTestId('evolution-metric-water')).toHaveTextContent(
      '3,5 l',
    )
    expect(
      screen
        .getAllByTestId('evolution-row-sleep')
        .map((row) => row.getAttribute('data-date')),
    ).toEqual(['2026-10-06', '2026-10-11'])

    // Cambiar a Últimos 30 días: incluye también 2026-09-21
    await user.click(screen.getByRole('button', { name: 'Últimos 30 días' }))
    expect(screen.getByTestId('evolution-metric-sleep')).toHaveTextContent(
      '21,5 h',
    )
    expect(screen.getByTestId('evolution-metric-water')).toHaveTextContent(
      '4,5 l',
    )
    expect(
      screen
        .getAllByTestId('evolution-row-sleep')
        .map((row) => row.getAttribute('data-date')),
    ).toEqual(['2026-09-21', '2026-10-06', '2026-10-11'])
    await vi.dynamicImportSettled()
    expect(
      screen
        .getAllByTestId('sleep-training-data-row')
        .map((row) => row.getAttribute('data-date')),
    ).toEqual(['2026-09-21', '2026-10-06', '2026-10-11'])

    // Filtrar por tipo de hábito: Agua muestra solo hidratación y oculta el resto
    const habitFilter = screen.getByRole('group', { name: 'Tipo de hábito' })
    await user.click(within(habitFilter).getByRole('button', { name: 'Agua' }))
    expect(screen.getByTestId('evolution-chart-water')).toBeVisible()
    expect(
      screen.queryByTestId('evolution-chart-sleep'),
    ).not.toBeInTheDocument()
    expect(
      screen.queryByTestId('evolution-chart-activity'),
    ).not.toBeInTheDocument()
    expect(screen.queryByTestId('sleep-training-chart')).not.toBeInTheDocument()

    // Volver a Todos y navegar a Horas de sueño desde la gráfica combinada de HU14
    await user.click(within(habitFilter).getByRole('button', { name: 'Todos' }))
    await user.click(
      screen.getByRole('button', { name: 'Ir a horas de sueño' }),
    )
    expect(
      screen.getByRole('heading', {
        level: 1,
        name: 'Registrar horas de sueño',
      }),
    ).toBeVisible()
  })
})
