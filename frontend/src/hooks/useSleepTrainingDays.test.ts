import { act, renderHook, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { SleepTrainingDay } from '../types/sleepTraining'
import { useSleepTrainingDays } from './useSleepTrainingDays'

const days: SleepTrainingDay[] = [
  { fecha: '2026-10-10', horasSueno: 0, entrenamiento: true },
  { fecha: '2026-10-11', horasSueno: 7.5, entrenamiento: false },
]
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
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
})

describe('useSleepTrainingDays', () => {
  it('expone la carga y los datos ordenados del servicio', async () => {
    fetchMock.mockResolvedValue(jsonResponse([...days].reverse()))
    const { result } = renderHook(() => useSleepTrainingDays())

    expect(result.current.loading).toBe(true)
    await waitFor(() => expect(result.current.loading).toBe(false))
    expect(result.current).toMatchObject({
      days,
      error: null,
    })
  })

  it('conserva una lista vacía cuando no hay registros', async () => {
    fetchMock.mockResolvedValue(jsonResponse([]))
    const { result } = renderHook(() => useSleepTrainingDays())

    await waitFor(() => expect(result.current.loading).toBe(false))
    expect(result.current.days).toEqual([])
    expect(result.current.error).toBeNull()
  })

  it('expone errores y permite reintentar la consulta', async () => {
    fetchMock
      .mockRejectedValueOnce(new TypeError('Failed to fetch'))
      .mockResolvedValueOnce(jsonResponse(days))
    const { result } = renderHook(() => useSleepTrainingDays())

    await waitFor(() => expect(result.current.error).not.toBeNull())
    expect(result.current.days).toBeNull()

    act(() => result.current.retry())
    await waitFor(() => expect(result.current.days).toEqual(days))
    expect(result.current.error).toBeNull()
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })

  it('no consulta el servicio mientras está inactivo', () => {
    renderHook(() => useSleepTrainingDays(false))
    expect(fetchMock).not.toHaveBeenCalled()
  })
})
