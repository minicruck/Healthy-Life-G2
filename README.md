# Healthy Life · Seguimiento de hábitos saludables (E2)

Proyecto **Healthy Life**, módulo **E2 — Seguimiento de hábitos saludables**, desarrollado por el equipo **Scrum & Run (Grupo 2)** para Procesos de Software, Universidad Rey Juan Carlos, curso 2026-27.

La aplicación permite registrar actividades físicas, sueño y agua, consultar historiales, establecer objetivos personales y valorar la calidad del descanso. El frontend y el backend se ejecutan conjuntamente mediante Docker Compose y los datos se almacenan en SQLite.

## Funcionalidades implementadas

| Historia | Función |
| --- | --- |
| HU1 | Registrar una actividad física con tipo, fecha, intensidad y observaciones opcionales |
| HU2 | Registrar y editar descansos, consultar el historial y las estadísticas de sueño |
| HU3 | Registrar consumos de agua y consultar el total diario |
| HU4 | Elegir intensidad baja, moderada o alta y consultarla en el historial |
| HU5 | Consultar las estadísticas de los hábitos y su evolución por periodo |
| HU6 | Consultar el historial de actividades físicas, ordenado por fecha |
| HU7 | Corregir o eliminar una actividad desde el historial y actualizar el progreso semanal |
| HU8 | Fijar un objetivo de entrenamiento de 1 a 7 días por semana y consultar el progreso |
| HU9 | Fijar o modificar la meta diaria de hidratación |
| HU10 | Configurar un objetivo mínimo de sueño y mostrar avisos de cumplimiento |
| HU11 | Registrar una valoración de calidad del sueño de 1 a 5 con comentario opcional |
| HU12 | Recibir felicitaciones por metas semanales cumplidas |
| HU13 | Activar recordatorios periódicos para beber agua ([uso y permisos](docs/hu13-notifications.md)) |
| HU14 | Comparar el descanso y la actividad por día con una gráfica de sueño y entrenamiento |
| HU15 | Descargar un informe mensual en CSV a partir de las estadísticas |

Las funcionalidades terminadas del **Sprint 2** son HU3, HU6, HU8, HU9, HU10 y HU11. HU1 y HU2 ya estaban completas al finalizar el Sprint 1.

La navegación agrupa los registros de actividad, sueño y agua y los accesos a los objetivos y la calidad del sueño. **Ver historial** abre las actividades desde la cabecera del registro. **Ver estadísticas e historial** lleva al seguimiento del sueño. En **Agua** se puede registrar un consumo, ajustar la meta diaria y configurar los recordatorios del navegador en la misma pantalla.

### Recorrido de la demo

1. En Actividad, registra un entrenamiento con fecha e intensidad. Abre el historial, corrige el registro y comprueba el cambio. Para probar el borrado utiliza un registro de prueba.
2. Fija un objetivo de días de entrenamiento, anota un descanso y registra un consumo de agua. Consulta el progreso de cada objetivo. Los recordatorios de agua necesitan permiso del navegador.
3. En Sueño, compara dos días con distinto nivel de actividad. La gráfica permite comparar los registros de sueño y entrenamiento del usuario.
4. Abre las estadísticas, selecciona un mes con registros y pulsa **Exportar reporte CSV**. El navegador genera el archivo `healthy-life-AAAA-MM.csv`.
5. Consulta los logros desde la cabecera. La felicitación depende del objetivo configurado y de los registros reales de la semana.

## Tecnologías y estructura

- **Frontend:** React, TypeScript, Vite; servido por Nginx en Docker.
- **Backend:** Node.js, Express y TypeScript.
- **Persistencia:** SQLite en un volumen Docker.
- **Comunicación:** API HTTP con datos JSON.

```text
Healthy-Life-G2/
├── frontend/         # Interfaz, servicios y pruebas
├── backend/          # API, persistencia y pruebas
├── docs/             # Contratos de API de las historias
├── docker/           # Guía y comprobación básica del despliegue
├── compose.yaml      # Frontend, backend y volumen SQLite
├── Dockerfile.frontend
└── Dockerfile.backend
```

## Arranque con Docker

Requiere Docker Desktop o Docker Engine con Compose. No es necesario instalar Node.js en el equipo para arrancar los contenedores.

Desde la raíz del repositorio, donde está `compose.yaml`:

```sh
docker compose up --build -d
docker compose ps
```

Una vez que `backend` aparezca como `healthy`:

- **Aplicación:** http://localhost:5173
- **API:** http://localhost:3001
- **Estado del backend:** http://localhost:3001/api/health (respuesta `{"status":"ok"}`)

Para consultar los registros o detener la aplicación sin borrar datos:

```sh
docker compose logs --tail=100 backend frontend
docker compose down
```

La base de datos permanece en el volumen `healthy_life_db`. **No ejecutes `docker compose down -v`** si deseas conservar los registros. Los puertos 3001 y 5173 deben estar libres.

Guía ampliada: [Despliegue con Docker](docker/README.md).

## API

Las rutas actuales emplean el usuario de demostración configurado en `DEMO_USER_ID`, por defecto `demo-user`.

| Método | Ruta | Uso |
| --- | --- | --- |
| GET | `/api/health` | Estado del backend |
| GET / POST | `/api/activities` | Historial y alta de actividades |
| PATCH / DELETE | `/api/activities/:id` | Editar o eliminar una actividad del usuario configurado |
| GET / POST | `/api/sleep` | Historial y alta de descansos |
| PATCH | `/api/sleep/:id` | Edición de un descanso |
| GET | `/api/sleep-training` | Datos diarios para comparar descanso y entrenamiento |
| GET / POST | `/api/water` | Historial y alta de consumos |
| GET | `/api/water/today` | Consumo del día |
| GET / PUT | `/api/hydration-goal` | Meta diaria de agua |
| GET / PUT | `/api/training-goal` | Objetivo y progreso semanal de entrenamiento |
| GET / PUT | `/api/sleep-goal` | Objetivo mínimo de sueño y comprobación de cumplimiento |
| GET / POST | `/api/sleep-quality` | Valoraciones de la calidad del sueño |

Al crear una actividad se debe enviar `intensity` con uno de los valores `low`, `moderate` o `high`. La validación rechaza una intensidad vacía. Las estadísticas y el informe CSV se calculan en el navegador a partir de los registros obtenidos de la API.

Más información en los contratos de [HU1](docs/hu1-api.md), [HU4](docs/hu4-api.md), [HU2](docs/hu2-api.md), [HU3](docs/hu3-api.md), [HU7](docs/hu7-api.md), [HU8](docs/hu8-api.md), [HU9](docs/hu9-api.md), [HU10](docs/hu10-api.md) y [HU11](docs/sleep-quality-api.md). El historial de HU6 utiliza `GET /api/activities`.

## Pruebas

Las pruebas de backend y frontend se pueden ejecutar por separado con Node.js y npm:

```sh
cd backend
npm ci
npm run typecheck
npm test

cd ../frontend
npm ci
npm run typecheck
npm test
npm run build
```

Las pruebas de navegador requieren instalar los navegadores de Playwright y ejecutar `npm run test:e2e` desde `frontend/`. Con los contenedores arrancados, ejecuta `node docker/smoke-test.mjs` desde la raíz para comprobar el estado de la API, el alta de una actividad con intensidad moderada y su lectura inmediata. Queda una actividad identificada por `docker-smoke-` en la base de datos de la demo.

También existe un workflow de GitHub Actions que comprueba TypeScript, pruebas unitarias y compilación en las Pull Requests. Una PR no debe darse por revisada únicamente porque los checks sean correctos.

## Colaboración y Definition of Done

- El código se prepara en ramas individuales y se integra en `main` mediante Pull Request.
- Otro miembro revisa los cambios y se validan los criterios de aceptación de la historia.
- Se comprueban las pruebas y el funcionamiento de los cambios antes de fusionar.
- No se incluyen contraseñas, secretos ni archivos `.env` con credenciales en el repositorio.

## Limitaciones e integración futura

La versión actual está diseñada para ejecutarse de forma aislada, con un usuario local de demostración. La integración de cuentas de usuario y la lectura de archivos de datos simulados procedentes de otros módulos no forman parte de las rutas funcionales actuales y no deben presentarse como implementadas.

## Felicitaciones semanales

La aplicación evalúa las metas de actividad, sueño e hidratación de lunes a domingo. El icono situado en el banner permite consultar los logros manualmente y cada consulta vuelve a leer los datos guardados.

Una meta de sueño o agua se considera cumplida cuando el objetivo diario se alcanza los siete días de la semana. El objetivo de actividad usa el progreso semanal configurado.

La programación automática se encuentra en `frontend/src/components/WeeklyCongratulations.tsx`:

```typescript
export const WEEKLY_CONGRATULATION_SCHEDULE = {
  dayOfWeek: 1,
  hour: 12,
  minute: 0,
}
```

`dayOfWeek: 1` significa lunes. Puede modificarse manualmente `dayOfWeek`, `hour` y `minute`. El popup automático solo aparece si existe al menos un logro nuevo. Se evita repetir la felicitación de una meta dentro de la misma semana y el mensaje permanece visible hasta que el usuario lo cierre.
