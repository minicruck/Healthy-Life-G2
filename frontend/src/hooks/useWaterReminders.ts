import { useCallback, useEffect, useRef, useState } from 'react'
import {
  DEFAULT_WATER_REMINDERS,
  WATER_REMINDER_KEY,
  isWaterReminderDue,
  notificationPermission,
  readWaterReminders,
  scheduleWaterReminder,
  stopWaterReminders,
  writeWaterReminders,
  type ReminderInterval,
  type WaterReminderSettings,
} from '../lib/waterReminders'

const PERMISSION_MESSAGE =
  'Debes permitir las notificaciones de este sitio en los ajustes del navegador.'
const STORAGE_MESSAGE =
  'No se ha podido guardar o recuperar tu preferencia en este navegador.'
const UNSUPPORTED_MESSAGE =
  'Este navegador o conexión no permite enviar notificaciones. Abre la aplicación en localhost o mediante HTTPS con un navegador compatible.'

// El constructor sirve en escritorio. En navegadores móviles que requieren
// un service worker, se utiliza la misma notificación mediante su registro.
async function showWaterReminder(stillEnabled: () => boolean) {
  const options = {
    body: 'Recuerda beber agua. Puedes registrar tu consumo en Healthy Life.',
    tag: 'healthy-life-water-reminder',
  }
  if (!stillEnabled()) return
  try {
    new Notification('Healthy Life · Hora de beber agua', options)
    return
  } catch (error) {
    if (!('serviceWorker' in navigator)) throw error
  }
  const registration = await navigator.serviceWorker.register(
    import.meta.env.BASE_URL + 'water-reminders-sw.js',
  )
  // El registro puede estar instalándose en la primera notificación.
  const worker = registration.active ? registration : await new Promise<ServiceWorkerRegistration>((resolve, reject) => {
    const timeout = window.setTimeout(
      () => reject(new Error('No se ha activado el servicio de notificaciones.')),
      10_000,
    )
    void navigator.serviceWorker.ready.then((ready) => {
      window.clearTimeout(timeout)
      resolve(ready)
    }, (error) => {
      window.clearTimeout(timeout)
      reject(error)
    })
  })
  if (stillEnabled()) {
    await worker.showNotification('Healthy Life · Hora de beber agua', options)
  }
}

function initialSettings(): WaterReminderSettings {
  try {
    const saved = readWaterReminders()
    return notificationPermission() === 'granted'
      ? saved
      : stopWaterReminders(saved)
  } catch {
    return { ...DEFAULT_WATER_REMINDERS }
  }
}

export function useWaterReminders() {
  const [settings, setSettings] = useState(initialSettings)
  const syncSettings = useCallback((next: WaterReminderSettings) => {
    setSettings((current) =>
      current.enabled === next.enabled &&
      current.interval === next.interval &&
      current.nextAt === next.nextAt ? current : next,
    )
  }, [])
  const [permission, setPermission] = useState(notificationPermission)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const requesting = useRef(false)
  const sending = useRef(false)
  const mounted = useRef(true)

  const save = useCallback((next: WaterReminderSettings) => {
    try {
      writeWaterReminders(next)
      setSettings(next)
      return true
    } catch {
      setError(STORAGE_MESSAGE)
      setSettings(stopWaterReminders(next))
      return false
    }
  }, [])

  const disable = useCallback(() => {
    setError(null)
    save(stopWaterReminders(settings))
  }, [save, settings])

  async function enable() {
    if (requesting.current) return
    setError(null)
    let current = notificationPermission()
    if (current === 'unsupported') {
      setError(UNSUPPORTED_MESSAGE)
      return
    }
    if (current === 'denied') {
      setError(PERMISSION_MESSAGE)
      return
    }
    requesting.current = true
    setBusy(true)
    try {
      if (current === 'default') current = await Notification.requestPermission()
      if (!mounted.current) return
      setPermission(current)
      if (current !== 'granted' || notificationPermission() !== 'granted') {
        setError(PERMISSION_MESSAGE)
        return
      }
      save(scheduleWaterReminder(settings.interval))
    } catch {
      if (mounted.current) setError('No se ha podido solicitar el permiso de notificación.')
    } finally {
      requesting.current = false
      if (mounted.current) setBusy(false)
    }
  }

  function changeInterval(interval: ReminderInterval) {
    setError(null)
    save(settings.enabled
      ? scheduleWaterReminder(interval)
      : { enabled: false, interval, nextAt: null })
  }

  useEffect(() => {
    mounted.current = true
    let disposed = false
    let permissionStatus: PermissionStatus | undefined

    function stillEnabled(expected: WaterReminderSettings) {
      if (disposed || notificationPermission() !== 'granted') return false
      try {
        const saved = readWaterReminders()
        return saved.enabled &&
          saved.interval === expected.interval &&
          saved.nextAt === expected.nextAt
      } catch {
        return false
      }
    }

    async function check() {
      if (disposed || sending.current) return
      const currentPermission = notificationPermission()
      setPermission(currentPermission)
      let saved: WaterReminderSettings
      try {
        saved = readWaterReminders()
      } catch {
        setError(STORAGE_MESSAGE)
        setSettings((current) => stopWaterReminders(current))
        return
      }
      if (currentPermission !== 'granted') {
        if (saved.enabled) {
          save(stopWaterReminders(saved))
          setError(currentPermission === 'unsupported' ? UNSUPPORTED_MESSAGE : PERMISSION_MESSAGE)
        }
        else syncSettings(saved)
        return
      }
      syncSettings(saved)
      if (!isWaterReminderDue(saved)) return

      sending.current = true
      async function sendDue() {
        if (disposed || notificationPermission() !== 'granted') return
        const latest = readWaterReminders()
        if (!isWaterReminderDue(latest)) return
        const next = scheduleWaterReminder(latest.interval)
        if (!save(next)) return
        try {
          await showWaterReminder(() => stillEnabled(next))
        } catch {
          if (stillEnabled(next)) {
            save(stopWaterReminders(next))
            setError('No se ha podido mostrar la notificación. Comprueba los permisos y vuelve a activar los recordatorios.')
          }
        }
      }
      try {
        // En navegadores con Web Locks, dos pestañas no reclaman el mismo aviso.
        if (navigator.locks) {
          await navigator.locks.request(WATER_REMINDER_KEY, sendDue)
        } else {
          await sendDue()
        }
      } catch {
        if (!disposed) {
          setError(STORAGE_MESSAGE)
          setSettings((current) => stopWaterReminders(current))
        }
      } finally {
        sending.current = false
      }
    }

    const refresh = () => { void check() }
    const onStorage = (event: StorageEvent) => {
      if (event.key === WATER_REMINDER_KEY || event.key === null) refresh()
    }
    refresh()
    const timer = window.setInterval(refresh, 5_000)
    window.addEventListener('focus', refresh)
    window.addEventListener('storage', onStorage)
    document.addEventListener('visibilitychange', refresh)
    if (notificationPermission() !== 'unsupported' && navigator.permissions) {
      void navigator.permissions.query({ name: 'notifications' }).then((status) => {
        if (disposed) return
        permissionStatus = status
        status.addEventListener('change', refresh)
      }).catch(() => { /* Algunos navegadores no exponen este permiso. */ })
    }
    return () => {
      disposed = true
      mounted.current = false
      window.clearInterval(timer)
      window.removeEventListener('focus', refresh)
      window.removeEventListener('storage', onStorage)
      document.removeEventListener('visibilitychange', refresh)
      permissionStatus?.removeEventListener('change', refresh)
    }
  }, [save, syncSettings])

  return { settings, permission, busy, error, enable, disable, changeInterval }
}

export type WaterReminders = ReturnType<typeof useWaterReminders>
