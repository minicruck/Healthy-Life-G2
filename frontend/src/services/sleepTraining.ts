import { isRealCalendarDate } from '../lib/activityValidation'
import type { SleepTrainingDay } from '../types/sleepTraining'

type SleepTrainingApiErrorKind = 'network' | 'http' | 'unexpected'

export class SleepTrainingApiError extends Error {
  readonly kind: SleepTrainingApiErrorKind
  readonly status?: number

  constructor(
    kind: SleepTrainingApiErrorKind,
    message: string,
    status?: number,
  ) {
    super(message)
    this.name = 'SleepTrainingApiError'
    this.kind = kind
    this.status = status
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function getBaseUrl() {
  return (
    import.meta.env.VITE_API_BASE_URL?.trim() || 'http://localhost:3001'
  ).replace(/\/+$/, '')
}

function isSleepTrainingDay(value: unknown): value is SleepTrainingDay {
  return (
    isRecord(value) &&
    typeof value.fecha === 'string' &&
    isRealCalendarDate(value.fecha) &&
    typeof value.horasSueno === 'number' &&
    Number.isFinite(value.horasSueno) &&
    value.horasSueno >= 0 &&
    typeof value.entrenamiento === 'boolean'
  )
}

function httpError(status: number, body: unknown): SleepTrainingApiError {
  const message =
    isRecord(body) &&
    isRecord(body.error) &&
    typeof body.error.message === 'string'
      ? body.error.message
      : 'No se han podido consultar los datos de sueño y entrenamiento.'
  return new SleepTrainingApiError('http', message, status)
}

async function readDays(response: Response): Promise<SleepTrainingDay[]> {
  let body: unknown
  try {
    body = await response.json()
  } catch {
    if (!response.ok) throw httpError(response.status, undefined)
    throw new SleepTrainingApiError(
      'unexpected',
      'El servidor ha devuelto datos de sueño y entrenamiento inesperados.',
      response.status,
    )
  }

  if (!response.ok) throw httpError(response.status, body)
  if (response.status !== 200 || !Array.isArray(body)) {
    throw new SleepTrainingApiError(
      'unexpected',
      'El servidor ha devuelto datos de sueño y entrenamiento inesperados.',
      response.status,
    )
  }

  const days: SleepTrainingDay[] = []
  for (const item of body) {
    if (!isSleepTrainingDay(item)) {
      throw new SleepTrainingApiError(
        'unexpected',
        'El servidor ha devuelto datos de sueño y entrenamiento inválidos.',
        response.status,
      )
    }
    days.push({
      fecha: item.fecha,
      horasSueno: item.horasSueno,
      entrenamiento: item.entrenamiento,
    })
  }

  days.sort((left, right) => left.fecha.localeCompare(right.fecha))
  if (
    days.some((day, index) => index > 0 && days[index - 1].fecha === day.fecha)
  ) {
    throw new SleepTrainingApiError(
      'unexpected',
      'El servidor ha devuelto fechas de sueño y entrenamiento repetidas.',
      response.status,
    )
  }
  return days
}

export async function getSleepTrainingDays(
  options: { signal?: AbortSignal } = {},
): Promise<SleepTrainingDay[]> {
  let response: Response
  try {
    response = await fetch(`${getBaseUrl()}/api/sleep-training`, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal: options.signal,
    })
  } catch {
    throw new SleepTrainingApiError(
      'network',
      options.signal?.aborted
        ? 'Se ha cancelado la consulta de sueño y entrenamiento.'
        : 'No se ha podido conectar con el servidor para consultar sueño y entrenamiento.',
    )
  }
  return readDays(response)
}
