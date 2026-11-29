# KÓSMOS

App personal de organización universitaria y financiera. Funciona en el navegador y se puede **instalar como app** en Windows, Mac, Android y iPhone. Tus datos se guardan en la nube (Supabase) y se sincronizan en tiempo real entre tu PC y tu celular.

## Fase 1 (incluida)

- **Inicio de sesión** con correo y contraseña. Si todavía no configuras Supabase, la app abre en **modo demo** (los datos quedan solo en ese navegador).
- **Hoy (Dashboard):** promedio global del ciclo, materias activas, cuenta regresiva a la próxima evaluación, próximas 5 evaluaciones y progreso por materia.
- **Materias y Notas:** ciclos académicos (uno activo), materias con código, color y UV (Unidades Valorativas, entero, 4 por defecto), y actividades evaluadas con porcentaje (máximo 100% por materia), nota de 0.00 a 10.00 y fecha.
  - Promedio de cada materia = promedio ponderado de las actividades **ya calificadas**, más el porcentaje evaluado (ej. "Promedio: 8.45 | Evaluado: 60%").
  - Promedio ponderado del ciclo = Σ(nota de la materia × UV) ÷ Σ UV. Entran las materias del ciclo activo con al menos una actividad calificada; junto al promedio se muestra el total de UV consideradas.
  - En el detalle de cada materia también se ve la nota final si lo pendiente fuera 0.00.
- **Calendario:** vista mensual y vista agenda (ideal en el celular). Toda actividad con fecha aparece sola en el calendario con el color de su materia. También puedes crear evaluaciones desde el calendario.

## Fase 2 (incluida)

- **Tracker de Tareas:** tareas con materia opcional, descripción, fecha límite, prioridad (Alta, Media, Baja) y avance de 0% a 100% (slider o botones rápidos desde la tarjeta). El estado se calcula solo: 0% = pendiente, 1-99% = en progreso, 100% = completada. Filtros por estado, materia y prioridad.
- **Banco de Recursos:** sube archivos (PDF, Word, Excel, PowerPoint, imágenes, ZIP; máximo 50 MB) a un bucket privado de Supabase Storage o guarda enlaces. Filtros por materia/General y tipo, búsqueda por título o etiqueta, y botones para abrir, descargar y eliminar (eliminar también borra el archivo de la nube). En modo demo solo se pueden guardar enlaces.
- **Hoy:** resumen de tareas prioritarias (vencidas, de hoy y de alta prioridad) con su avance.

## Fase 3 (incluida)

- **Finanzas:** montos en USD con 2 decimales exactos (`numeric(10,2)`).
  - Tarjetas del mes elegido: **Balance disponible** (acumulado de todos los ingresos menos todos los gastos hasta ese mes), **Ingresos del mes** y **Gastos del mes** (con el % del presupuesto total si existe).
  - Movimientos (ingreso o gasto) con monto, categoría, descripción y fecha (hoy por defecto). Filtros por mes (`YYYY-MM`), tipo y categoría; se pueden editar y eliminar.
  - Presupuestos mensuales por categoría con barra de consumo: cian (Nebula) por debajo del 80% y rosa (Pulse) desde el 80% o al excederse. Se pueden copiar los del mes anterior.
  - Gráficas ligeras (HTML/CSS, sin librerías): gastos por categoría y ingresos vs. gastos de los últimos 6 meses.
  - Metas de ahorro con monto meta, ahorrado, fecha límite opcional y botón **Abonar** (también permite retirar).
- **Hoy:** tarjeta de resumen financiero del mes (balance disponible y gastos) con enlace a Finanzas.

## Paso 1 · Crear tu proyecto gratis en Supabase

1. Entra a [supabase.com](https://supabase.com) y pulsa **Start your project**. Regístrate (puedes usar tu cuenta de GitHub).
2. Pulsa **New project**:
   - **Name:** `kosmos`
   - **Database Password:** inventa una contraseña y guárdala.
   - **Region:** la más cercana (por ejemplo, *East US*).
   - Plan **Free**. Pulsa **Create new project** y espera 1-2 minutos.

## Paso 2 · Crear las tablas (ejecutar `schema.sql`)

1. En el menú izquierdo de Supabase abre **SQL Editor** y pulsa **New query**.
2. Abre el archivo [`supabase/schema.sql`](supabase/schema.sql) de este repositorio, copia **todo** su contenido y pégalo en el editor.
3. Pulsa **Run**. Debe decir *Success. No rows returned*.

Esto crea las tablas `academic_cycles`, `subjects`, `evaluations`, `tasks`, `resources`, `transactions`, `budgets` y `savings_goals`, el bucket privado `resources` para archivos, activa la seguridad por usuario (RLS: cada persona solo ve sus propios datos) y activa la sincronización en tiempo real.

## Paso 3 · Configurar el inicio de sesión

1. Ve a **Authentication > Sign In / Providers > Email** y verifica que **Email** esté activado.
2. (Opcional, recomendado para uso personal) Desactiva **Confirm email** para poder entrar apenas te registres. Si lo dejas activado, al registrarte te llegará un correo que debes confirmar.
3. Cuando publiques la app en internet, ve a **Authentication > URL Configuration** y pon la dirección de tu app en **Site URL**.

## Paso 4 · Pegar tus credenciales en `.env.local`

1. En Supabase pulsa **Connect** (arriba) o ve a **Project Settings > API**.
2. Copia el **Project URL** y la clave **anon public** (también puede aparecer como *publishable key*).
3. En la carpeta del proyecto, copia `.env.example` con el nombre `.env.local` y pega tus datos:

```bash
NEXT_PUBLIC_SUPABASE_URL=https://xxxxxxxx.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJhbGciOi...
```

> La clave *anon* es pública por diseño: la seguridad la da RLS. **Nunca** uses aquí la clave `service_role`.

## Paso 5 · Ejecutar la app en tu computadora

Requisito: [Node.js](https://nodejs.org) 20 o superior.

```bash
npm install
npm run dev
```

Abre <http://localhost:3000>, crea tu cuenta y listo.

Otros comandos:

| Comando | Para qué sirve |
| --- | --- |
| `npm run build && npm start` | Versión optimizada (activa el modo sin conexión) |
| `npm run lint` | Revisa el estilo del código |
| `npm run typecheck` | Revisa errores de TypeScript |
| `npm test` | Pruebas de los cálculos de promedios |

## Paso 6 · Publicar e instalar en el celular y la PC

Para usarla en el celular, la app debe estar publicada en internet (con HTTPS). La forma más fácil es [Vercel](https://vercel.com) (gratis):

1. En Vercel pulsa **Add New > Project** e importa este repositorio de GitHub.
2. En **Environment Variables** agrega `NEXT_PUBLIC_SUPABASE_URL` y `NEXT_PUBLIC_SUPABASE_ANON_KEY` con los mismos valores del paso 4.
3. Pulsa **Deploy**. Copia la dirección que te da Vercel y ponla en Supabase como **Site URL** (paso 3).

Instalar como app:

- **Windows / Mac (Chrome o Edge):** abre la dirección y pulsa el ícono de **Instalar** en la barra de direcciones (o menú ⋮ > *Instalar KÓSMOS*).
- **Android (Chrome):** menú ⋮ > **Agregar a pantalla de inicio** / **Instalar app**.
- **iPhone (Safari):** botón **Compartir** > **Agregar a pantalla de inicio**.

## Estructura

```
src/app/                 Pantallas (login, Hoy, Materias, Calendario, Tareas, Recursos, Finanzas)
src/components/          Interfaz (navegación, formularios, vistas)
src/lib/grades.ts        Cálculo de promedios
src/lib/tasks.ts         Estado, urgencia y orden de tareas
src/lib/resources.ts     Tipos de archivo, búsqueda y etiquetas
src/lib/data/            Guardado en Supabase o en modo demo (navegador)
supabase/schema.sql      Tablas, Storage, seguridad RLS y tiempo real
public/manifest.json     Configuración de la app instalable (PWA)
public/sw.js             Service worker (abrir sin conexión)
```
