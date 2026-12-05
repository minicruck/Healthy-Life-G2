import { render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import SleepTrainingSection from './SleepTrainingSection'

const fetchMock = vi.fn<typeof fetch>()
const jsonResponse = (body: unknown) =>
  new Response(JSON.stringify(body), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  })

beforeEach(() => {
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
              contentRect: { width: 640, height: 260 },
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
})

describe('SleepTrainingSection', () => {
  it('renders the API values for the selected period without plotting missing sleep as zero', async () => {
    fetchMock.mockResolvedValue(
      jsonResponse([
        { fecha: '2026-10-04', horasSueno: 8, entrenamiento: false },
        { fecha: '2026-10-10', horasSueno: 0, entrenamiento: true },
        { fecha: '2026-10-11', horasSueno: 7.5, entrenamiento: false },
      ]),
    )

    render(
      <SleepTrainingSection
        active
        revision={0}
        period="7"
        today="2026-10-11"
      />,
    )

    await vi.dynamicImportSettled()
    expect(await screen.findByTestId('sleep-training-chart')).toBeVisible()
    expect(
      screen
        .getAllByTestId('sleep-training-data-row')
        .map((row) => [
          row.getAttribute('data-date'),
          row.getAttribute('data-hours-slept'),
          row.getAttribute('data-training'),
        ]),
    ).toEqual([
      ['2026-10-10', '0', 'true'],
      ['2026-10-11', '7.5', 'false'],
    ])
    expect(
      screen.getAllByTestId('sleep-training-data-row')[0],
    ).toHaveTextContent('sin registro de sueño')
    expect(screen.getByRole('list', { name: 'Leyenda' })).toHaveTextContent(
      'Horas de sueño',
    )
    expect(screen.getByRole('list', { name: 'Leyenda' })).toHaveTextContent(
      'Día de entrenamiento',
    )
  }, 15_000)

  it('muestra el estado vacío y oculta la gráfica sin datos', async () => {
    fetchMock.mockResolvedValue(jsonResponse([]))

    render(
      <SleepTrainingSection
        active
        revision={0}
        period="all"
        today="2026-10-11"
      />,
    )

    expect(
      await screen.findByText(
        'Aún no hay datos de sueño o entrenamiento registrados para mostrar.',
      ),
    ).toBeVisible()
    expect(screen.queryByTestId('sleep-training-chart')).not.toBeInTheDocument()
  })
})
