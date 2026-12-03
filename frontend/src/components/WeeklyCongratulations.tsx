import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { getHydrationGoal } from '../services/hydrationGoal'
import { getSleepGoal } from '../services/sleepGoal'
import { getSleepRecords } from '../services/sleep'
import { getTrainingGoal } from '../services/trainingGoal'
import { listWaterEntries } from '../services/water'
import './WeeklyCongratulations.css'

// Configurable schedule: Monday at 12:00 in Europe/Madrid.
export const WEEKLY_CONGRATULATION_SCHEDULE = {
  dayOfWeek: 1,
  hour: 12,
  minute: 0,
} as const

const USER_ID = 'demo-user'
const ACKNOWLEDGED_KEY = 'healthy-life-weekly-congratulations-acknowledged'
const PENDING_KEY = 'healthy-life-weekly-congratulations-pending'
const RECOVERY_KEY = 'healthy-life-weekly-congratulations-recovered'

const madridDate = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Europe/Madrid',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
})

function madridParts(date: Date) {
  const values = Object.fromEntries(
    madridDate.formatToParts(date).map((part) => [part.type, part.value]),
  )
  return {
    year: Number(values.year),
    month: Number(values.month),
    day: Number(values.day),
  }
}

function isoFromUtcDate(date: Date) {
  return date.toISOString().slice(0, 10)
}

function madridUtcDate(date: Date) {
  const { year, month, day } = madridParts(date)
  return new Date(Date.UTC(year, month - 1, day))
}

function getCurrentWeek(date: Date) {
  const current = madridUtcDate(date)
  const diff = (current.getUTCDay() + 6) % 7
  const monday = new Date(current.getTime() - diff * 24 * 60 * 60 * 1000)
  return {
    start: isoFromUtcDate(monday),
    end: isoFromUtcDate(new Date(monday.getTime() + 6 * 24 * 60 * 60 * 1000)),
  }
}

function weekKey(date: Date) {
  return getCurrentWeek(date).start
}

function getWeekDates(date: Date) {
  const { start } = getCurrentWeek(date)
  const [year, month, day] = start.split('-').map(Number)
  const monday = new Date(Date.UTC(year, month - 1, day))
  return Array.from({ length: 7 }, (_, index) =>
    isoFromUtcDate(new Date(monday.getTime() + index * 24 * 60 * 60 * 1000)),
  )
}

function acknowledgedKey(meta: string, date: Date) {
  return `${USER_ID}:${weekKey(date)}:${meta}`
}

function isAcknowledged(meta: string, date: Date) {
  try {
    const keys = JSON.parse(localStorage.getItem(ACKNOWLEDGED_KEY) ?? '[]')
    return Array.isArray(keys) && keys.includes(acknowledgedKey(meta, date))
  } catch {
    return false
  }
}

function acknowledge(meta: string, date: Date) {
  try {
    const stored = JSON.parse(localStorage.getItem(ACKNOWLEDGED_KEY) ?? '[]')
    const keys = Array.isArray(stored) ? stored : []
    const key = acknowledgedKey(meta, date)
    if (!keys.includes(key)) {
      localStorage.setItem(ACKNOWLEDGED_KEY, JSON.stringify([...keys, key]))
    }
  } catch {
    localStorage.setItem(ACKNOWLEDGED_KEY, JSON.stringify([acknowledgedKey(meta, date)]))
  }
}

function savePending(goals: string[]) {
  if (goals.length === 0) return
  try {
    const stored = JSON.parse(localStorage.getItem(PENDING_KEY) ?? '[]')
    const pending = Array.isArray(stored)
      ? stored.filter((item): item is string => typeof item === 'string')
      : []
    localStorage.setItem(PENDING_KEY, JSON.stringify([...new Set([...pending, ...goals])]))
  } catch {
    localStorage.setItem(PENDING_KEY, JSON.stringify(goals))
  }
}

function loadPending(): string[] {
  try {
    const value = JSON.parse(localStorage.getItem(PENDING_KEY) ?? '[]')
    return Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : []
  } catch {
    return []
  }
}

export function isCongratulationTime(now: Date) {
  const parts = madridParts(now)
  const madridDate = new Date(Date.UTC(parts.year, parts.month - 1, parts.day))
  const hour = Number(new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/Madrid', hour: '2-digit', hourCycle: 'h23',
  }).format(now))
  const minute = Number(new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/Madrid', minute: '2-digit', hourCycle: 'h23',
  }).format(now))
  return (
    madridDate.getUTCDay() === WEEKLY_CONGRATULATION_SCHEDULE.dayOfWeek &&
    hour === WEEKLY_CONGRATULATION_SCHEDULE.hour &&
    minute === WEEKLY_CONGRATULATION_SCHEDULE.minute
  )
}

export function isScheduleRecoveryTime(now: Date) {
  const parts = madridParts(now)
  const madridWeekday = new Date(Date.UTC(parts.year, parts.month - 1, parts.day)).getUTCDay()
  const hour = Number(new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/Madrid', hour: '2-digit', hourCycle: 'h23',
  }).format(now))
  const minute = Number(new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/Madrid', minute: '2-digit', hourCycle: 'h23',
  }).format(now))
  if (madridWeekday === 1) {
    return hour > WEEKLY_CONGRATULATION_SCHEDULE.hour ||
      (hour === WEEKLY_CONGRATULATION_SCHEDULE.hour && minute >= WEEKLY_CONGRATULATION_SCHEDULE.minute)
  }
  return madridWeekday >= 2 || madridWeekday === 0
}

export default function WeeklyCongratulations({
  automaticScheduleCheck = import.meta.env.MODE !== 'test' &&
    import.meta.env.VITE_DISABLE_WEEKLY_CONGRATULATIONS !== 'true',
  activityRevision = 0,
}: {
  automaticScheduleCheck?: boolean
  activityRevision?: number
} = {}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [open, setOpen] = useState(false)
  const [loading, setLoading] = useState(false)
  const [completed, setCompleted] = useState<string[]>([])
  const [error, setError] = useState<string | null>(null)
  const automaticInFlight = useRef(false)
  const automaticQueued = useRef(false)
  const previousActivityRevision = useRef(activityRevision)

  async function loadAchievements() {
    setLoading(true)
    setError(null)

    const now = new Date()
    const previousWeek = new Date(
      madridUtcDate(now).getTime() - 7 * 24 * 60 * 60 * 1000 + 12 * 60 * 60 * 1000,
    )
    const previousWeekDates = getWeekDates(previousWeek)
    const weeks = [previousWeek, now]
    const evaluationDate = madridUtcDate(now).toISOString().slice(0, 10)
    const results = await Promise.allSettled([
      getTrainingGoal(evaluationDate),
      getSleepGoal(evaluationDate),
      getSleepRecords(),
      getHydrationGoal(),
      listWaterEntries(),
      getTrainingGoal(previousWeekDates[6]),
    ])

    const goals: { message: string; meta: string; date: Date }[] = []

    for (const [result, date] of [[results[5], previousWeek], [results[0], now]] as const) {
      if (
        result.status === 'fulfilled' &&
        result.value.weekStart === weekKey(date) &&
        result.value.daysPerWeek !== null &&
        result.value.remainingDays === 0 &&
        !isAcknowledged('activity', date)
      ) {
        const training = result.value
        goals.push({
          message: `Actividad: ${training.completedDays} de ${training.daysPerWeek} días cumplidos`,
          meta: 'activity',
          date,
        })
      }
    }

    for (const date of weeks) {
      const weekDates = getWeekDates(date)
      if (weekDates[6] > evaluationDate) continue
      if (results[1].status === 'fulfilled' && results[2].status === 'fulfilled') {
        const sleepGoal = results[1].value
        const sleepRecords = results[2].value
        if (sleepGoal.minHours !== null && !isAcknowledged('sleep', date)) {
          const totalsByDate = new Map<string, number>()
          for (const record of sleepRecords) {
            if (weekDates.includes(record.sleepDate)) {
              totalsByDate.set(record.sleepDate, (totalsByDate.get(record.sleepDate) ?? 0) + record.hoursSlept)
            }
          }
          const completedEveryDay = weekDates.every(
            (day) => (totalsByDate.get(day) ?? 0) >= sleepGoal.minHours!,
          )
          if (completedEveryDay) {
            goals.push({
              message: `Sueño: objetivo diario de ${sleepGoal.minHours} h alcanzado durante toda la semana`,
              meta: 'sleep',
              date,
            })
          }
        }
      }

      if (results[3].status === 'fulfilled' && results[4].status === 'fulfilled') {
        const hydrationGoal = results[3].value
        const entries = results[4].value
        if (hydrationGoal.litersPerDay !== null && !isAcknowledged('water', date)) {
          const totalsByDate = new Map<string, number>()
          for (const entry of entries) {
            if (weekDates.includes(entry.consumedDate)) {
              totalsByDate.set(entry.consumedDate, (totalsByDate.get(entry.consumedDate) ?? 0) + entry.amountMl)
            }
          }
          const completedEveryDay = weekDates.every(
            (day) => (totalsByDate.get(day) ?? 0) >= hydrationGoal.litersPerDay! * 1000,
          )
          if (completedEveryDay) {
            goals.push({
              message: `Hidratación: objetivo diario de ${hydrationGoal.litersPerDay} litros alcanzado durante toda la semana`,
              meta: 'water',
              date,
            })
          }
        }
      }
    }

    const pending = loadPending()
    const messages = goals.map((goal) => goal.message)
    setCompleted([...new Set([...pending, ...messages])])
    setLoading(false)

    if (results.every((result) => result.status === 'rejected')) {
      setError('No se han podido consultar tus objetivos en este momento.')
    }

    return { goals, complete: results.every((result) => result.status === 'fulfilled') }
  }

  async function openManual() {
    const { goals } = await loadAchievements()
    setOpen(true)
    savePending(goals.map((goal) => goal.message))
    for (const goal of goals) acknowledge(goal.meta, goal.date)
  }

  useLayoutEffect(() => {
    const element = dialog.current
    if (open) {
      if (typeof element?.showModal === 'function') element.showModal()
      else element?.setAttribute('open', '')
    } else if (typeof element?.close === 'function') {
      element.close()
    } else {
      element?.removeAttribute('open')
    }
  }, [open])

  useEffect(() => {
    const pending = loadPending()
    setCompleted(pending)

    if (pending.length > 0) setOpen(true)
    const activityChanged = previousActivityRevision.current !== activityRevision
    previousActivityRevision.current = activityRevision

    const checkSchedule = (force = false) => {
      const now = new Date()
      const scheduleHasPassed = isScheduleRecoveryTime(now)
      if (!scheduleHasPassed && !force) return

      const key = `${USER_ID}:${isoFromUtcDate(madridUtcDate(now))}`
      if (!force && localStorage.getItem(RECOVERY_KEY) === key) return
      if (automaticInFlight.current) {
        if (force) automaticQueued.current = true
        return
      }
      automaticInFlight.current = true

      void (async () => {
        try {
          const { goals, complete } = await loadAchievements()
          if (complete) {
            localStorage.setItem(RECOVERY_KEY, key)
          }
          if (goals.length === 0) return
          savePending(goals.map((goal) => goal.message))
          for (const goal of goals) {
            acknowledge(goal.meta, goal.date)
          }
          setOpen(true)
        } finally {
          automaticInFlight.current = false
          if (automaticQueued.current) {
            automaticQueued.current = false
            checkSchedule(true)
          }
        }
      })()
    }

    if (automaticScheduleCheck) {
      checkSchedule(activityChanged)
      const interval = setInterval(() => checkSchedule(), 30_000)
      return () => clearInterval(interval)
    }
  }, [activityRevision, automaticScheduleCheck])

  function close() {
    localStorage.removeItem(PENDING_KEY)
    setOpen(false)
  }

  return (
    <>
      <button
        type="button"
        className="weekly-congratulations-trigger"
        aria-label="Abrir felicitación semanal"
        title="Felicitación semanal"
        onClick={() => void openManual()}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M12 3v3M5.6 5.6l2.1 2.1M18.4 5.6l-2.1 2.1M3 12h3M18 12h3M7.5 10.5a4.5 4.5 0 1 0 9 0a4.5 4.5 0 1 0-9 0Z" />
          <path d="M8.5 21h7M9.5 15.5h5l1 5.5h-7l1-5.5Z" />
        </svg>
      </button>

      <dialog
        ref={dialog}
        className="weekly-congratulations-dialog"
        aria-modal="true"
        aria-labelledby="weekly-congratulations-title"
        aria-describedby="weekly-congratulations-description"
        onCancel={(event) => {
          event.preventDefault()
          close()
        }}
      >
        <div className="weekly-congratulations-heading">
          <span className="weekly-congratulations-mark" aria-hidden="true">✦</span>
          <div>
            <p>RECONOCIMIENTO SEMANAL</p>
            <h2 id="weekly-congratulations-title">¡Buen trabajo, {USER_ID}!</h2>
          </div>
          <button type="button" className="weekly-congratulations-close" aria-label="Cerrar felicitación" onClick={close}>×</button>
        </div>

        <p id="weekly-congratulations-description" className="weekly-congratulations-intro">
          Estos son los objetivos que has completado:
        </p>

        {loading ? (
          <p className="weekly-congratulations-status" role="status">Consultando tus objetivos guardados…</p>
        ) : completed.length > 0 ? (
          <>
            <ul className="weekly-congratulations-list">
              {completed.map((goal) => (
                <li key={goal}><span aria-hidden="true">✓</span>{goal}</li>
              ))}
            </ul>
            {error && <div className="weekly-congratulations-error" role="alert"><p>{error}</p></div>}
          </>
        ) : error ? (
          <div className="weekly-congratulations-error" role="alert"><p>{error}</p></div>
        ) : (
          <div className="weekly-congratulations-empty">
            <h3>Tu siguiente logro te espera</h3>
            <p>Aún no tienes objetivos completados. Sigue registrando tus hábitos y vuelve a consultarlo.</p>
          </div>
        )}

        <button type="button" className="weekly-congratulations-done" onClick={close}>Seguir avanzando</button>
      </dialog>
    </>
  )
}
