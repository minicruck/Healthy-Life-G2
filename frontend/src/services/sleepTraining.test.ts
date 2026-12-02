import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { SleepTrainingDay } from '../types/sleepTraining'
import { getSleepTrainingDays, SleepTrainingApiError } from './sleepTraining'

const days: SleepTrainingDay[] = [
  { fecha: '2026-10-10', horasSueno: 0, entrenamiento: true },
  { fecha: '2026-10-11', horasSueno: 7.5, entrenamiento: false },
]
const invalidBodies: unknown[] = [
  [{ fecha: '2026-02-30', horasSueno: 8, entrenamiento: false }],
  [{ fecha: '2026-10-10', horasSueno: -1, entrenamiento: false }],
  [{ fecha: '2026-10-10', horasSueno: 8, entrenamiento: 'sí' }],
  [
    { fecha: '2026-10-10', horasSueno: 8, entrenamiento: false },
    { fecha: '2026-10-10', horasSueno: 7, entrenamiento: true },
  ],
]
const fetchMock = vi.fn<typeof fetch>()
const jsonResponse = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })

beforeEach(() => {
  fetchMock.mockReset()
  vi.stubGlobal('fetch', fetchMock)
  vi.stubEnv('VITE_API_BASE_URL', '')
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
})

describe('GET /api/sleep-training', () => {
  it('consulta el endpoint y ordena cronológicamente los datos recibidos', async () => {
    const signal = new AbortController().signal
    fetchMock.mockResolvedValue(jsonResponse([...days].reverse()))

    await expect(getSleepTrainingDays({ signal })).resolves.toEqual(days)
    expect(fetchMock).toHaveBeenCalledOnce()
    expect(fetchMock).toHaveBeenCalledWith(
      'http://localhost:3001/api/sleep-training',
      {
        method: 'GET',
        headers: { Accept: 'application/json' },
        signal,
      },
    )
  })

  it('usa la URL configurada y devuelve una lista vacía si no hay registros', async () => {
    vi.stubEnv('VITE_API_BASE_URL', ' https://healthy.example.test/e2/// ')
    fetchMock.mockResolvedValue(jsonResponse([]))

    await expect(getSleepTrainingDays()).resolves.toEqual([])
    expect(fetchMock.mock.calls[0][0]).toBe(
      'https://healthy.example.test/e2/api/sleep-training',
    )
  })

  it.each(invalidBodies)(
    'rechaza respuestas con datos inválidos: %j',
    async (body) => {
      fetchMock.mockResolvedValue(jsonResponse(body))

      await expect(getSleepTrainingDays()).rejects.toMatchObject({
        name: 'SleepTrainingApiError',
        kind: 'unexpected',
        status: 200,
      })
    },
  )

  it('devuelve errores HTTP y de red explícitos', async () => {
    fetchMock.mockResolvedValue(
      jsonResponse({ error: { message: 'Servicio no disponible.' } }, 503),
    )
    await expect(getSleepTrainingDays()).rejects.toMatchObject({
      name: 'SleepTrainingApiError',
      kind: 'http',
      status: 503,
      message: 'Servicio no disponible.',
    } satisfies Partial<SleepTrainingApiError>)

    fetchMock.mockRejectedValue(new TypeError('Failed to fetch'))
    await expect(getSleepTrainingDays()).rejects.toMatchObject({
      name: 'SleepTrainingApiError',
      kind: 'network',
    })
  })
})
