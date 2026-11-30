# HU14 — Gráfica de sueño y entrenamiento

## GET /api/sleep-training

Devuelve los días que tienen al menos un registro de sueño o de actividad física del usuario configurado. Los días se ordenan cronológicamente y las horas de varios registros de sueño se suman. Las fechas sin registros en ambas categorías no se generan.

```json
[
  {
    "fecha": "2026-11-27",
    "horasSueno": 7.5,
    "entrenamiento": false
  },
  {
    "fecha": "2026-11-28",
    "horasSueno": 0,
    "entrenamiento": true
  }
]
```

`fecha` conserva el formato `YYYY-MM-DD`. `horasSueno` es el total de horas guardadas para esa fecha, o `0` si no hay sueño. `entrenamiento` es `true` si hay una o más actividades ese día. El modelo actual de actividades no almacena duración. Si el usuario no tiene registros, se devuelve `200 OK` con `[]`.

La consulta solo considera datos asociados al usuario configurado en el backend. No modifica ni crea registros.
