// Definición de la API. Separada de server.ts para poder probarla sin
// arrancar un servidor real (los tests usan una base de datos en memoria).
import express, {
  type NextFunction,
  type Request,
  type Response,
} from "express";
import cors from "cors";
import type { DatabaseSync } from "node:sqlite";
import {
  findHydrationGoal,
  findSleepQualityByDate,
  insertActivity,
  updateActivity,
  deleteActivity,
  insertSleep,
  insertWater,
  listActivities,
  listSleep,
  listSleepTrainingDays,
  listSleepQuality,
  listWater,
  findSleep,
  updateSleep,
  getWaterTotal,
  saveHydrationGoal,
  saveSleepQuality,
  type ActivityRow,
  type SleepQualityRow,
  type SleepRow,
  type WaterRow,
} from "./db.ts";
import {
  parseSleepId,
  validateHydrationGoal,
  validateNewActivity,
  validateActivityUpdate,
  validateNewSleep,
  validateNewSleepQuality,
  validateNewWater,
  validateSleepUpdate,
} from "./validation.ts";
import { getMadridToday } from "./sleepCalendar.ts";
import { getTrainingWeek } from "./trainingWeek.ts";
import {
  countTrainingDays,
  findTrainingGoal,
  saveTrainingGoal,
} from "./db.ts";
import { validateTrainingGoal } from "./validation.ts";
import { saveSleepGoal } from "./db.ts";
import { validateSleepCheckDate, validateSleepGoal } from "./validation.ts";
import { buildSleepGoalSummary } from "./sleepGoal.ts";

export interface AppConfig {
  db: DatabaseSync;
  /** Usuario de prueba hasta integrar las cuentas de E1. */
  demoUserId: string;
  /** Origen del frontend permitido por CORS (Vite: http://localhost:5173). */
  corsOrigin: string;
}

function toApi(row: ActivityRow) {
  return {
    id: row.id,
    activityType: row.activity_type,
    activityDate: row.activity_date,
    notes: row.notes,
    intensity: row.intensity ?? null,
    createdAt: row.created_at,
  };
}

function errorBody(code: string, message: string) {
  return { error: { code, message } };
}

function sleepToApi(row: SleepRow) {
  return {
    id: row.id,
    sleepDate: row.sleep_date,
    hoursSlept: row.hours_slept,
    sleepType: row.sleep_type,
    createdAt: row.created_at,
  };
}

function waterToApi(row: WaterRow) {
  return {
    id: row.id,
    amountMl: row.amount_ml,
    consumedDate: row.consumed_date,
    createdAt: row.created_at,
  };
}

function sleepQualityToApi(row: SleepQualityRow) {
  return {
    id: row.id,
    sleepDate: row.sleep_date,
    rating: row.rating,
    notes: row.notes,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function createApp({ db, demoUserId, corsOrigin }: AppConfig) {
  const app = express();
  app.use(cors({ origin: corsOrigin }));
  app.use(express.json({ limit: "10kb" }));

  app.get("/api/health", (_req, res) => {
    res.json({ status: "ok" });
  });

  // HU8 — Objetivo de días distintos con actividad en la semana actual de Madrid.
  // HU8/HU12 — Objetivo de días distintos. Sin date evalúa la semana actual;
  // con date evalúa completa la semana natural que contiene esa fecha.
  function trainingGoalSummary(checkDate?: string) {
    const today = getMadridToday();
    const evaluationDate = checkDate ?? today;
    const { weekStart, weekEnd } = getTrainingWeek(evaluationDate);
    const goal = findTrainingGoal(db, demoUserId);
    const completedThrough = checkDate ? evaluationDate : today;
    const completedDays = countTrainingDays(db, demoUserId, weekStart, completedThrough);
    return {
      daysPerWeek: goal?.days_per_week ?? null,
      completedDays,
      remainingDays:
        goal === undefined ? null : Math.max(0, goal.days_per_week - completedDays),
      weekStart,
      weekEnd,
      updatedAt: goal?.updated_at ?? null,
    };
  }

  app.get("/api/training-goal", (req, res) => {
    const checkDate = typeof req.query.date === "string" ? req.query.date : undefined;
    if (checkDate !== undefined && !/^\d{4}-\d{2}-\d{2}$/.test(checkDate)) {
      res.status(400).json(errorBody("VALIDATION_ERROR", "La fecha de evaluación no es válida."));
      return;
    }
    res.json(trainingGoalSummary(checkDate));
  });

  app.put("/api/training-goal", (req, res) => {
    const result = validateTrainingGoal(req.body);
    if (!result.ok) {
      res.status(400).json(errorBody("VALIDATION_ERROR", result.message));
      return;
    }
    saveTrainingGoal(db, demoUserId, result.value.daysPerWeek);
    res.json(trainingGoalSummary());
  });

  // HU10 — Objetivo mínimo de horas de sueño y cumplimiento diario.
  // ?date=YYYY-MM-DD evalúa el aviso sobre ese día (el del registro recién guardado).
  app.get("/api/sleep-goal", (req, res) => {
    const today = getMadridToday();
    const date = validateSleepCheckDate(req.query.date, today);
    if (!date.ok) {
      res.status(400).json(errorBody("VALIDATION_ERROR", date.message));
      return;
    }
    res.json(buildSleepGoalSummary(db, demoUserId, today, date.value));
  });

  app.put("/api/sleep-goal", (req, res) => {
    const result = validateSleepGoal(req.body);
    if (!result.ok) {
      res.status(400).json(errorBody("VALIDATION_ERROR", result.message));
      return;
    }
    saveSleepGoal(db, demoUserId, result.value.minHours);
    res.json(buildSleepGoalSummary(db, demoUserId));
  });

  // HU9 — Configurar meta diaria de hidratación.
  app.get("/api/hydration-goal", (_req, res) => {
    const goal = findHydrationGoal(db, demoUserId);
    res.json({
      litersPerDay: goal?.liters_per_day ?? null,
      updatedAt: goal?.updated_at ?? null,
    });
  });

  app.put("/api/hydration-goal", (req, res) => {
    const result = validateHydrationGoal(req.body);
    if (!result.ok) {
      res.status(400).json(errorBody("VALIDATION_ERROR", result.message));
      return;
    }
    const goal = saveHydrationGoal(db, demoUserId, result.value.litersPerDay);
    res.json({
      litersPerDay: goal.liters_per_day,
      updatedAt: goal.updated_at,
    });
  });

  // HU1 — Registrar actividad física
  app.post("/api/activities", (req, res) => {
    const result = validateNewActivity(req.body);
    if (!result.ok) {
      res.status(400).json(errorBody("VALIDATION_ERROR", result.message));
      return;
    }
    const row = insertActivity(db, { userId: demoUserId, ...result.value });
    res.status(201).json(toApi(row));
  });

  // Auxiliar: permite comprobar que lo registrado se ha guardado.
  app.get("/api/activities", (_req, res) => {
    res.json(listActivities(db, demoUserId).map(toApi));
  });

  // HU7 — Se validan los campos editables, sin exigir nuevos campos de alta.
  app.patch("/api/activities/:id", (req, res) => {
    const id = parseSleepId(req.params.id);
    if (id === null) {
      res.status(400).json(errorBody("VALIDATION_ERROR", "El identificador de la actividad no es válido."));
      return;
    }
    const result = validateActivityUpdate(req.body);
    if (!result.ok) {
      res.status(400).json(errorBody("VALIDATION_ERROR", result.message));
      return;
    }
    const row = updateActivity(db, id, { userId: demoUserId, ...result.value });
    if (!row) {
      res.status(404).json(errorBody("NOT_FOUND", "No se encuentra la actividad."));
      return;
    }
    res.json(toApi(row));
  });

  app.delete("/api/activities/:id", (req, res) => {
    const id = parseSleepId(req.params.id);
    if (id === null) {
      res.status(400).json(errorBody("VALIDATION_ERROR", "El identificador de la actividad no es válido."));
      return;
    }
    if (!deleteActivity(db, demoUserId, id)) {
      res.status(404).json(errorBody("NOT_FOUND", "No se encuentra la actividad."));
      return;
    }
    res.status(204).end();
  });

  // HU2 — Registrar horas de sueño. La identidad la proporciona el servidor.
  app.post("/api/sleep", (req, res) => {
    const result = validateNewSleep(req.body);
    if (!result.ok) {
      res.status(400).json(errorBody("VALIDATION_ERROR", result.message));
      return;
    }
    const row = insertSleep(db, { userId: demoUserId, ...result.value });
    res.status(201).json(sleepToApi(row));
  });

  // Auxiliar: registros del usuario configurado, del más reciente al más antiguo.
  app.get("/api/sleep", (_req, res) => {
    res.json(listSleep(db, demoUserId).map(sleepToApi));
  });

  app.get("/api/sleep-training", (_req, res) => {
    res.json(
      listSleepTrainingDays(db, demoUserId).map((day) => ({
        fecha: day.date,
        horasSueno: day.sleep_hours,
        entrenamiento: day.has_training === 1,
      })),
    );
  });

  // PATCH usa los tres campos editables completos; nunca cambia id, usuario ni createdAt.
  app.patch("/api/sleep/:id", (req, res) => {
    const id = parseSleepId(req.params.id);
    if (id === null) {
      res
        .status(400)
        .json(
          errorBody(
            "VALIDATION_ERROR",
            "El identificador del registro no es válido.",
          ),
        );
      return;
    }
    if (!findSleep(db, id, demoUserId)) {
      res
        .status(404)
        .json(errorBody("NOT_FOUND", "Registro de sueño no encontrado."));
      return;
    }
    const result = validateSleepUpdate(req.body);
    if (!result.ok) {
      res.status(400).json(errorBody("VALIDATION_ERROR", result.message));
      return;
    }
    const row = updateSleep(db, id, demoUserId, result.value);
    if (!row) {
      res
        .status(404)
        .json(errorBody("NOT_FOUND", "Registro de sueño no encontrado."));
      return;
    }
    res.json(sleepToApi(row));
  });

  // Calidad del sueño — registrar sensación de calidad (1 a 5) y comentario por noche.
  app.get("/api/sleep-quality", (req, res) => {
    const date = req.query.date;
    if (typeof date === "string") {
      const record = findSleepQualityByDate(db, demoUserId, date);
      res.json({
        exists: record !== undefined,
        record: record ? sleepQualityToApi(record) : null,
      });
      return;
    }
    res.json(listSleepQuality(db, demoUserId).map(sleepQualityToApi));
  });

  app.post("/api/sleep-quality", (req, res) => {
    const result = validateNewSleepQuality(req.body);
    if (!result.ok) {
      res.status(400).json(errorBody("VALIDATION_ERROR", result.message));
      return;
    }

    const existing = findSleepQualityByDate(
      db,
      demoUserId,
      result.value.sleepDate,
    );
    if (existing && !result.value.overwrite) {
      res.status(409).json({
        error: {
          code: "ALREADY_EXISTS",
          message:
            "Ya existe una valoración para esta noche. ¿Deseas sustituirla?",
        },
        existing: sleepQualityToApi(existing),
      });
      return;
    }

    const saved = saveSleepQuality(db, {
      userId: demoUserId,
      sleepDate: result.value.sleepDate,
      rating: result.value.rating,
      notes: result.value.notes,
    });

    res.status(saved.replaced ? 200 : 201).json({
      ...sleepQualityToApi(saved.row),
      replaced: saved.replaced,
    });
  });

  // HU3 — Registrar consumo diario de agua.
  app.post("/api/water", (req, res) => {
    const result = validateNewWater(req.body);
    if (!result.ok) {
      res.status(400).json(errorBody("VALIDATION_ERROR", result.message));
      return;
    }
    const consumedDate = getMadridToday();
    const row = insertWater(db, {
      userId: demoUserId,
      consumedDate,
      ...result.value,
    });
    res.status(201).json({
      ...waterToApi(row),
      dailyTotalMl: getWaterTotal(db, demoUserId, consumedDate),
    });
  });

  app.get("/api/water", (_req, res) => {
    res.json(listWater(db, demoUserId).map(waterToApi));
  });

  app.get("/api/water/today", (_req, res) => {
    const date = getMadridToday();
    res.json({ date, totalMl: getWaterTotal(db, demoUserId, date) });
  });

  app.use("/api", (_req, res) => {
    res.status(404).json(errorBody("NOT_FOUND", "Recurso no encontrado."));
  });

  // JSON mal formado o errores inesperados: nunca se exponen detalles internos.
  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    const e = err as { type?: string; status?: number };
    if (e?.type === "entity.parse.failed") {
      res
        .status(400)
        .json(errorBody("VALIDATION_ERROR", "El cuerpo no es un JSON válido."));
      return;
    }
    if (e?.type === "entity.too.large") {
      res
        .status(413)
        .json(
          errorBody("PAYLOAD_TOO_LARGE", "La petición es demasiado grande."),
        );
      return;
    }
    console.error(err);
    res
      .status(500)
      .json(errorBody("INTERNAL_ERROR", "Error interno del servidor."));
  });

  return app;
}
