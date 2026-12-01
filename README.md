# Mi espacio

App personal de finanzas, metas, cartas al futuro y tablero de sueños. Sitio estático instalable (PWA): todos los datos se guardan en el dispositivo (localStorage e IndexedDB). No usa servidor ni cuentas.

- `index.html` estilos y estructura
- `app.js` lógica de la app
- `sw.js` funcionamiento sin conexión
- `manifest.webmanifest` e íconos para instalarla

Para publicar una nueva versión, cambia `CACHE` en `sw.js` para que los teléfonos descarguen la actualización.
