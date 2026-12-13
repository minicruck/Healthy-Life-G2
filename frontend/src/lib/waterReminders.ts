export const WATER_REMINDER_KEY = 'healthy-life-water-reminders'
export const WATER_REMINDER_INTERVALS = [15, 30, 60, 120] as const
export type ReminderInterval = (typeof WATER_REMINDER_INTERVALS)[number]

export type WaterReminderSettings = {
  enabled: boolean
  interval: ReminderInterval
  nextAt: number | null
}

export const DEFAULT_WATER_REMINDERS: WaterReminderSettings = {
  enabled: false,
  interval: 60,
  nextAt: null,
}

export function readWaterReminders(): WaterReminderSettings {
  const raw = localStorage.getItem(WATER_REMINDER_KEY)
  if (raw === null) return { ...DEFAULT_WATER_REMINDERS }
  try {
    const value = JSON.parse(raw)
    if (!value || !WATER_REMINDER_INTERVALS.includes(value.interval))
      return { ...DEFAULT_WATER_REMINDERS }
    const enabled =
      value.enabled === true &&
      typeof value.nextAt === 'number' &&
      Number.isFinite(value.nextAt) &&
      value.nextAt > 0
    return {
      enabled,
      interval: value.interval,
      nextAt: enabled ? value.nextAt : null,
    }
  } catch {
    return { ...DEFAULT_WATER_REMINDERS }
  }
}

export function writeWaterReminders(settings: WaterReminderSettings): void {
  localStorage.setItem(WATER_REMINDER_KEY, JSON.stringify(settings))
}

export function scheduleWaterReminder(
  interval: ReminderInterval,
  now = Date.now(),
): WaterReminderSettings {
  return { enabled: true, interval, nextAt: now + interval * 60_000 }
}

export function stopWaterReminders(
  settings: WaterReminderSettings,
): WaterReminderSettings {
  return { ...settings, enabled: false, nextAt: null }
}

// Si se vuelve a abrir la aplicación después de varios intervalos, se envía
// un solo aviso y se programa el siguiente desde ese momento.
export function isWaterReminderDue(
  settings: WaterReminderSettings,
  now = Date.now(),
): boolean {
  return settings.enabled && settings.nextAt !== null && now >= settings.nextAt
}

export function notificationPermission(): NotificationPermission | 'unsupported' {
  if (
    typeof Notification === 'undefined' ||
    window.isSecureContext === false ||
    typeof Notification.requestPermission !== 'function'
  ) {
    return 'unsupported'
  }
  return Notification.permission
}
