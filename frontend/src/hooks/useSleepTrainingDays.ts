import { useCallback, useEffect, useState } from 'react'
import {
  getSleepTrainingDays,
  SleepTrainingApiError,
} from '../services/sleepTraining'
import type { SleepTrainingDay } from '../types/sleepTraining'

export function useSleepTrainingDays(active = true, revision = 0) {
  const [days, setDays] = useState<SleepTrainingDay[] | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [attempt, setAttempt] = useState(0)
  const retry = useCallback(() => setAttempt((value) => value + 1), [])

  useEffect(() => {
    if (!active) {
      setLoading(false)
      return
    }
    const controller = new AbortController()
    let obsolete = false
    setLoading(true)
    setError(null)

    getSleepTrainingDays({ signal: controller.signal })
      .then((result) => {
        if (!obsolete) setDays(result)
      })
      .catch((failure: unknown) => {
        if (obsolete) return
        setError(
          failure instanceof SleepTrainingApiError
            ? failure.message
            : 'No se han podido consultar los datos de sueño y entrenamiento.',
        )
      })
      .finally(() => {
        if (!obsolete) setLoading(false)
      })

    return () => {
      obsolete = true
      controller.abort()
    }
  }, [active, revision, attempt])

  return { days, loading, error, retry }
}
