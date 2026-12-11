import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useWaterReminders } from '../hooks/useWaterReminders'
import { readWaterReminders, scheduleWaterReminder, writeWaterReminders } from '../lib/waterReminders'
import WaterReminderSettings from './WaterReminderSettings'

let permission: NotificationPermission
const notify = vi.fn()
const request = vi.fn()

class BrowserNotification {
  static get permission() { return permission }
  static requestPermission = request
  constructor(title: string, options?: NotificationOptions) {
    notify(title, options)
  }
}

function Settings() {
  const reminders = useWaterReminders()
  return <WaterReminderSettings reminders={reminders} />
}

beforeEach(() => {
  localStorage.clear()
  permission = 'default'
  notify.mockClear()
  request.mockReset()
  vi.stubGlobal('Notification', BrowserNotification)
  vi.stubGlobal('isSecureContext', true)
  vi.useFakeTimers()
  vi.setSystemTime(new Date('2026-12-10T10:00:00Z'))
})

afterEach(() => {
  cleanup()
  vi.useRealTimers()
  vi.unstubAllGlobals()
  localStorage.clear()
})

async function activate() {
  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name: 'Activar recordatorios' }))
  })
}

describe('Ajustes de notificaciones de agua', () => {
  it('solicita permiso por acción del usuario, guarda y envía al llegar la hora', async () => {
    request.mockImplementation(async () => {
      permission = 'granted'
      return permission
    })
    render(<Settings />)
    expect(request).not.toHaveBeenCalled()
    fireEvent.change(screen.getByLabelText('Frecuencia del recordatorio'), {
      target: { value: '15' },
    })
    await activate()
    expect(request).toHaveBeenCalledTimes(1)
    expect(screen.getByText('Recordatorios activados.')).toBeVisible()
    expect(readWaterReminders().enabled).toBe(true)
    await act(async () => { await vi.advanceTimersByTimeAsync(899_999) })
    expect(notify).not.toHaveBeenCalled()
    await act(async () => { await vi.advanceTimersByTimeAsync(1) })
    expect(notify).toHaveBeenCalledTimes(1)
    expect(notify.mock.calls[0][0]).toContain('Hora de beber agua')
    await act(async () => { await vi.advanceTimersByTimeAsync(900_000) })
    expect(notify).toHaveBeenCalledTimes(2)
  })

  it('desactiva los avisos y conserva la preferencia al volver a entrar', async () => {
    permission = 'granted'
    const { unmount } = render(<Settings />)
    await activate()
    expect(request).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'Desactivar recordatorios' }))
    expect(readWaterReminders().enabled).toBe(false)
    unmount()
    render(<Settings />)
    expect(screen.getByText('Recordatorios desactivados.')).toBeVisible()
    await act(async () => { await vi.advanceTimersByTimeAsync(7_200_000) })
    expect(notify).not.toHaveBeenCalled()
  })

  it('no activa cuando el usuario deniega el permiso', async () => {
    request.mockImplementation(async () => {
      permission = 'denied'
      return permission
    })
    render(<Settings />)
    await activate()
    expect(screen.getByText('Recordatorios desactivados.')).toBeVisible()
    expect(screen.getByRole('alert')).toHaveTextContent('Debes permitir')
    expect(readWaterReminders().enabled).toBe(false)
    expect(notify).not.toHaveBeenCalled()
  })

  it('informa del permiso previamente denegado sin volver a solicitarlo', async () => {
    permission = 'denied'
    render(<Settings />)
    await activate()
    expect(request).not.toHaveBeenCalled()
    expect(screen.getByRole('alert')).toHaveTextContent('Debes permitir')
    expect(readWaterReminders().enabled).toBe(false)
  })

  it('informa si el navegador no ofrece notificaciones', async () => {
    vi.stubGlobal('Notification', undefined)
    render(<Settings />)
    await activate()
    expect(screen.getByRole('alert')).toHaveTextContent('no permite enviar notificaciones')
    expect(readWaterReminders().enabled).toBe(false)
  })

  it('mantiene activados los avisos después de recargar antes del plazo', async () => {
    permission = 'granted'
    const { unmount } = render(<Settings />)
    await activate()
    const nextAt = readWaterReminders().nextAt
    unmount()
    render(<Settings />)
    expect(screen.getByText('Recordatorios activados.')).toBeVisible()
    expect(readWaterReminders().nextAt).toBe(nextAt)
    expect(notify).not.toHaveBeenCalled()
  })

  it('recupera un solo aviso pendiente al reabrir la aplicación', async () => {
    permission = 'granted'
    writeWaterReminders(scheduleWaterReminder(15, Date.now() - 3_600_000))
    render(<Settings />)
    await act(async () => {})
    expect(notify).toHaveBeenCalledTimes(1)
    expect(readWaterReminders().nextAt).toBe(Date.now() + 900_000)
    await act(async () => { await vi.advanceTimersByTimeAsync(5000) })
    expect(notify).toHaveBeenCalledTimes(1)
  })

  it('desactiva si se revoca el permiso mientras la aplicación está abierta', async () => {
    permission = 'granted'
    render(<Settings />)
    await activate()
    permission = 'denied'
    await act(async () => { await vi.advanceTimersByTimeAsync(5000) })
    expect(readWaterReminders().enabled).toBe(false)
    expect(screen.getByText('Recordatorios desactivados.')).toBeVisible()
    expect(notify).not.toHaveBeenCalled()
  })

  it('reprograma desde el cambio de frecuencia sin duplicar avisos', async () => {
    permission = 'granted'
    render(<Settings />)
    await activate()
    await act(async () => { await vi.advanceTimersByTimeAsync(600_000) })
    fireEvent.change(screen.getByLabelText('Frecuencia del recordatorio'), {
      target: { value: '15' },
    })
    expect(readWaterReminders().nextAt).toBe(Date.now() + 900_000)
    await act(async () => { await vi.advanceTimersByTimeAsync(900_000) })
    expect(notify).toHaveBeenCalledTimes(1)
  })
})
