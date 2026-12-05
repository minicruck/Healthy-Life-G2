import { test, beforeEach, afterEach } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import { createApp } from "../src/app.ts";
import { openDatabase } from "../src/db.ts";
import { getMadridToday } from "../src/sleepCalendar.ts";

let db: ReturnType<typeof openDatabase>;
let app: ReturnType<typeof createApp>;

beforeEach(() => {
  db = openDatabase(":memory:");
  app = createApp({
    db,
    demoUserId: "test-user",
    corsOrigin: "http://localhost:5173",
  });
});

afterEach(() => db.close());

function priorDay(date: string, days: number): string {
  const [year, month, day] = date.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day - days))
    .toISOString()
    .slice(0, 10);
}

test("agrega horas y entrenamiento en la unión cronológica de fechas", async () => {
  const today = getMadridToday();
  const yesterday = priorDay(today, 1);
  const twoDaysAgo = priorDay(today, 2);

  await request(app).post("/api/sleep").send({
    sleepDate: today,
    hoursSlept: 6.5,
    sleepType: "night",
  });
  await request(app).post("/api/sleep").send({
    sleepDate: today,
    hoursSlept: 1.25,
    sleepType: "nap",
  });
  await request(app).post("/api/activities").send({
    activityType: "walking",
    activityDate: yesterday,
    intensity: "moderate",
  });
  await request(app).post("/api/activities").send({
    activityType: "gym",
    activityDate: today,
    intensity: "moderate",
  });
  await request(app).post("/api/sleep").send({
    sleepDate: twoDaysAgo,
    hoursSlept: 7,
    sleepType: "night",
  });

  const response = await request(app).get("/api/sleep-training");

  assert.equal(response.status, 200);
  assert.deepEqual(response.body, [
    { fecha: twoDaysAgo, horasSueno: 7, entrenamiento: false },
    { fecha: yesterday, horasSueno: 0, entrenamiento: true },
    { fecha: today, horasSueno: 7.75, entrenamiento: true },
  ]);
});

test("devuelve un array vacío cuando el usuario no tiene sueño ni actividad", async () => {
  assert.deepEqual((await request(app).get("/api/sleep-training")).body, []);
});

test("no incluye los registros de otros usuarios", async () => {
  const otherApp = createApp({
    db,
    demoUserId: "other-user",
    corsOrigin: "http://localhost:5173",
  });
  const date = priorDay(getMadridToday(), 1);
  await request(otherApp).post("/api/sleep").send({
    sleepDate: date,
    hoursSlept: 8,
    sleepType: "night",
  });
  await request(otherApp).post("/api/activities").send({
    activityType: "running",
    activityDate: date,
    intensity: "moderate",
  });

  assert.deepEqual((await request(app).get("/api/sleep-training")).body, []);
});
