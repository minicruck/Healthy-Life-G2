# HU13 — Recordatorios de hidratación (SCRUM-36)

En Agua, el apartado Ajustes de notificaciones permite elegir la frecuencia (15, 30, 60 o 120 minutos), activar los recordatorios y desactivarlos. La frecuencia inicial es de 60 minutos y los avisos empiezan desactivados.

Al activar se solicita el permiso de notificaciones del navegador, únicamente mediante una acción del usuario. Si se rechaza, está bloqueado o el navegador no es compatible, no se activa la programación y se informa al usuario.

La preferencia, frecuencia y próximo vencimiento se guardan en localStorage para este navegador y origen. No se modifica la API ni SQLite. La programación permanece activa al cambiar entre las pantallas del módulo. Al desactivar se cancela el siguiente aviso; si se vuelve a abrir la aplicación después de varios intervalos, se recupera como máximo un aviso.

Los recordatorios usan la API de notificaciones del navegador. Se incluye un service worker para navegadores que no permiten el constructor Notification. Se necesita localhost o HTTPS. No se garantiza el envío con todas las pestañas cerradas, ni cuando el sistema suspende el navegador; no se ha contratado un servicio de Web Push.

## Comprobación manual

1. Abrir la aplicación en localhost y entrar en Agua.
2. En Ajustes de notificaciones, elegir la frecuencia y activar. Conceder el permiso del navegador.
3. Comprobar el estado activo y el próximo aviso. Cambiar de sección y comprobar que el aviso llega al vencer el plazo.
4. Recargar y verificar la preferencia. Desactivar y comprobar que ya no llegan avisos.
5. Bloquear las notificaciones en los ajustes del sitio e intentar activar. Debe informar del bloqueo sin mostrar el estado activo.
6. Comprobar que se conserva el registro, el historial y la meta de agua.

Las pruebas automatizadas simulan permisos y vencimientos con temporizadores, sin esperar el tiempo real de los intervalos.
