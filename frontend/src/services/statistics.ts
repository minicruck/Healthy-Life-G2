import type { Activity } from '../types/activity'
import type { SleepRecord } from '../types/sleep'
import type { WaterEntry } from '../types/water'
import { listActivities } from './activities'
import { getHydrationGoal } from './hydrationGoal'
import { getSleepRecords } from './sleep'
import { getSleepGoal } from './sleepGoal'
import { getTrainingGoal } from './trainingGoal'
import { listWaterEntries } from './water'

export class StatisticsApiError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'StatisticsApiError'
  }
}

export interface HabitStatisticsData {
  activities: Activity[]
  sleep: SleepRecord[]
  water: WaterEntry[]
  trainingDaysPerWeek: number | null
  sleepMinHours: number | null
  hydrationLitersPerDay: number | null
}

/**
 * Los servicios ya validan cada respuesta. Si una consulta falla se informa del
 * error en lugar de presentar estadísticas parciales como si fueran completas.
 */
export async function getHabitStatistics(): Promise<HabitStatisticsData> {
  try {
    const [activities, sleep, water, training, sleepGoal, hydration] =
      await Promise.all([
        listActivities(),
        getSleepRecords(),
        listWaterEntries(),
        getTrainingGoal(),
        getSleepGoal(),
        getHydrationGoal(),
      ])
    return {
      activities,
      sleep,
      water,
      trainingDaysPerWeek: training.daysPerWeek,
      sleepMinHours: sleepGoal.minHours,
      hydrationLitersPerDay: hydration.litersPerDay,
    }
  } catch (reason) {
    throw new StatisticsApiError(
      reason instanceof Error
        ? reason.message
        : 'No se han podido cargar tus estadísticas. Comprueba la conexión y que el backend esté disponible.',
    )
  }
}
