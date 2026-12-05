import { useCallback, useEffect, useState } from 'react'
import {
  getHabitStatistics,
  type HabitStatisticsData,
} from '../services/statistics'

export function useHabitStatistics(active: boolean) {
  const [data, setData] = useState<HabitStatisticsData | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [attempt, setAttempt] = useState(0)
  const retry = useCallback(() => setAttempt((value) => value + 1), [])

  useEffect(() => {
    if (!active) return
    let obsolete = false
    setLoading(true)
    setError(null)

    getHabitStatistics()
      .then((result) => {
        if (!obsolete) setData(result)
      })
      .catch((reason: unknown) => {
        if (obsolete) return
        setError(
          reason instanceof Error
            ? reason.message
            : 'No se han podido cargar tus estadísticas. Vuelve a intentarlo.',
        )
      })
      .finally(() => {
        if (!obsolete) setLoading(false)
      })

    return () => {
      obsolete = true
    }
  }, [active, attempt])

  return { data, loading, error, retry }
}
