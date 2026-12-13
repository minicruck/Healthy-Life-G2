import type { WaterReminders } from '../hooks/useWaterReminders'
import {
  WATER_REMINDER_INTERVALS,
  type ReminderInterval,
} from '../lib/waterReminders'
import './WaterReminderSettings.css'

export default function WaterReminderSettings({
  reminders,
}: {
  reminders: WaterReminders
}) {
  const { settings, permission, busy, error, enable, disable, changeInterval } =
    reminders
  const active = settings.enabled && permission === 'granted'

  return (
    <section
      className="form-panel water-reminder-panel"
      aria-labelledby="water-reminders-heading"
    >
      <div className="form-heading">
        <h2 id="water-reminders-heading" tabIndex={-1}>Recordatorios de agua</h2>
        <span>Ajustes de notificaciones</span>
      </div>
      <p className="field-hint">
        Recibe un aviso del navegador para acordarte de beber agua.
      </p>
      <div className="goal-status" role="status">
        {active ? 'Recordatorios activados.' : 'Recordatorios desactivados.'}
      </div>
      <div className="form-field">
        <label htmlFor="water-reminder-interval">Frecuencia del recordatorio</label>
        <div className="select-wrap">
        <select
          id="water-reminder-interval"
          value={settings.interval}
          disabled={busy}
          onChange={(event) => changeInterval(Number(event.target.value) as ReminderInterval)}
        >
          {WATER_REMINDER_INTERVALS.map((interval) => (
            <option key={interval} value={interval}>
              {interval === 60 ? 'Cada hora' : interval === 120 ? 'Cada 2 horas' : `Cada ${interval} minutos`}
            </option>
          ))}
        </select>
          <svg className="select-chevron" viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>
        </div>
      </div>
      {active && settings.nextAt !== null && (
        <p className="field-hint">
          Próximo aviso a las{' '}
          {new Date(settings.nextAt).toLocaleTimeString('es-ES', {
            hour: '2-digit',
            minute: '2-digit',
          })}.
        </p>
      )}
      {permission === 'denied' && (
        <p className="validation-notice" role="status">
          Las notificaciones están bloqueadas. Debes permitirlas en los ajustes
          del sitio en tu navegador.
        </p>
      )}
      {permission === 'unsupported' && (
        <p className="field-hint">
          Las notificaciones necesitan un navegador compatible y una conexión
          HTTPS o localhost.
        </p>
      )}
      {error && <p className="validation-notice" role="alert">{error}</p>}
      <p className="field-hint">
        Los avisos funcionan mientras Healthy Life está abierto. Al volver a
        entrar se recupera un aviso pendiente, sin repetir todos los anteriores.
      </p>
      <div className="form-actions">
        <button
          type="button"
          className={active ? 'secondary-button' : 'save-button'}
          disabled={busy}
          aria-busy={busy}
          onClick={active ? disable : () => void enable()}
        >
          {busy ? 'Solicitando permiso…' : active ? 'Desactivar recordatorios' : 'Activar recordatorios'}
        </button>
      </div>
    </section>
  )
}
