# Forgelifting v2

Aplicación web progresiva (PWA) de coaching y planificación de Powerlifting con soporte completo para **Entrenador** y **Atletas**, funcionando **100% gratis** con archivos estáticos + Firebase (Auth y Firestore en plan Spark).

---

## 1. Archivos que debes copiar desde tu proyecto actual

Antes de subir la carpeta `forgelifting` a tu hosting, copia dentro de esta misma carpeta tus dos archivos multimedia (al mismo nivel que `index.html`):

- `logo.png`
- `header-video.mp4`

*(Si no están presentes, la app sigue funcionando sin romperse, pero mostrarlos le da tu identidad visual completa).*

---

## 2. Configurar las reglas de seguridad en Firebase (`firestore.rules`)

Es muy importante actualizar las reglas para proteger las rutinas de tus atletas y permitir la nueva estructura por bloques y registros:

1. Entra a [Firebase Console](https://console.firebase.google.com/) y abre tu proyecto `forgelifting-636d9`.
2. Ve a **Firestore Database → Reglas (Rules)**.
3. Copia todo el contenido del archivo `firestore.rules` incluido en esta carpeta y pégalo reemplazando las reglas anteriores.
4. Haz clic en **Publicar**.

---

## 3. Migración automática de atletas actuales (sin pérdida de datos)

No necesitas migrar nada manualmente:

- Cuando tú (el entrenador) o un atleta inicien sesión, la app detecta automáticamente si la rutina está en el formato anterior (v0 de semanas 1–8 o v1 de bloques con `sentadilla` / `sentadilla2`, etc.).
- Convierte en memoria todos los bloques, semanas, cargas, accesorios y valoraciones al nuevo esquema **v2** sin perder ningún dato.
- Cuando tú (como entrenador) abres a un atleta, la app guarda la nueva estructura en `routines/{uid}/blocks/{blockId}` y `routines/{uid}/logs/{blockId}` manteniendo los datos antiguos intactos como respaldo.

---

## 4. Estructura del proyecto

- `index.html` — Estructura principal, pantalla de login/registro/recuperación de contraseña, skeleton inicial y contenedores.
- `css/styles.css` — Estilos oscuros de Forgelifting, skeletons animados, cargador de discos, cronómetro y formato PDF (`@media print`).
- `js/config.js` — Configuración de Firebase, grupos de movimientos, biblioteca de 30 ejercicios y **Feature Flags** (`FEATURES`).
- `js/utils.js` — Fórmulas oficiales (DOTS grado 4, IPF GL 2020 Classic/Equipped, Wilks 2020, e1RM con RPE, cargador de discos, macros seguros) y modales/toasts.
- `js/migration.js` — Fábricas del esquema v2 y migración sin pérdidas desde versiones anteriores.
- `js/firebase.js` — Conexión Auth + Firestore con caché offline local y cola de guardado segura sin colisiones.
- `js/planner.js` — Planificación por familias de movimiento (sesiones ilimitadas por levantamiento, duración flexible de bloques, registro real + video + check-in semanal).
- `js/history.js` — Historial real con KPIs de e1RM, total proyectado, DOTS/GL y gráficas SVG.
- `js/calculators.js` — Calculadora 1RM/RPE + tabla de porcentajes, coeficientes IPF, intentos de competencia S/B/D, cargador visual de discos y nutrición (colapsable).
- `js/library.js` — Biblioteca con buscador, filtro por categoría y reproducción real de YouTube en modal.
- `js/rules.js` — Reglamento IPF con comandos oficiales, filtros por levantamiento y categorías de peso.
- `js/export.js` — Exportación directa de cualquier bloque a **PDF** y **Excel (CSV)**.
- `sw.js` y `manifest.json` — Soporte PWA e instalación en móvil con modo offline en el gimnasio.

---

## 5. Cómo activar Vlogs en el futuro

Cuando quieras mostrar la pestaña **Vlogs**:

1. Abre `js/config.js`.
2. Cambia `vlogs: false` a `vlogs: true` dentro de `FEATURES`.
3. Agrega tus tarjetas de videos dentro de `#sec-vlogs` en `index.html`.

---

## 6. Cómo subirlo gratis (Hosting \$0)

Como no requiere compilación ni servidor backend, puedes subir toda la carpeta directamente a cualquiera de estas opciones gratuitas:

- **Netlify Drop:** Arrastra la carpeta completa en [app.netlify.com/drop](https://app.netlify.com/drop).
- **Cloudflare Pages / Vercel:** Sube la carpeta o conéctala a un repositorio privado de GitHub.
- **Firebase Hosting:** Ejecuta `firebase deploy --only hosting` si usas Firebase CLI.
- **GitHub Pages:** Sube los archivos a un repositorio y activa Pages en la rama `main`.

> **Importante:** Para que el Service Worker (`sw.js`) y las notificaciones funcionen correctamente, abre la app desde un servidor HTTPS (o `localhost` en pruebas locales), no haciendo doble clic directo en `index.html` (`file://`).
