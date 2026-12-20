# Rift Calendar

Calendario mensual en español para seguir las competiciones de League of Legends. Muestra los horarios en tu zona horaria y permite filtrar por región, competición y tipo. Puedes guardar equipos favoritos como invitado o iniciar sesión para sincronizarlos. Incluye un calendario de demostración para explorar la aplicación desde el primer arranque.

## Desarrollo local

### Tipografía

Rift Calendar utiliza ABC Areal de Dinamo Typefaces bajo su licencia gratuita para fuentes, que incluye el uso web. El archivo se obtiene directamente de Dinamo y se conserva fuera de Git. [Descarga oficial de ABC Areal](https://abcdinamo.com/free/areal) · [Condiciones de licencia de Dinamo](https://abcdinamo.com/licenses)

Antes de ejecutar `bun run dev` o `bun run build` en una copia nueva, descarga el paquete desde el formulario oficial y copia `ABCArealSuperfamilyVariable.woff2` a `apps/web/src/app/`. En un despliegue, proporciona el mismo archivo en esa ruta durante la compilación desde almacenamiento privado con acceso autorizado.

### Servicios

Necesitas Bun 1.4.5 y Docker con Compose. Desde la raíz del repositorio, prepara primero la configuración local. Estos comandos de PowerShell conservan los archivos existentes.

```powershell
if (!(Test-Path .env)) { Copy-Item .env.example .env }
if (!(Test-Path apps/server/.env)) { Copy-Item apps/server/.env.example apps/server/.env }
if (!(Test-Path apps/web/.env)) { Set-Content apps/web/.env 'NEXT_PUBLIC_SERVER_URL=http://localhost:3000' }
```

En una instalación nueva, define `CLR_DB_PASSWORD` en el archivo `.env` de la raíz. En `apps/server/.env`, sustituye `YOUR_URL_ENCODED_PASSWORD` en `DATABASE_URL` por la misma contraseña codificada para URL y asigna a `BETTER_AUTH_SECRET` un secreto aleatorio de al menos 32 caracteres. Después, instala las dependencias, prepara PostgreSQL y arranca los dos servicios.

```powershell
bun install --frozen-lockfile
docker compose up -d --wait
bun run db:migrate
bun run dev
```

Abre [Rift Calendar](http://localhost:3001). El backend escucha en el puerto 3000 y PostgreSQL se publica únicamente en el puerto local 55432. El calendario de demostración y los favoritos de invitado funcionan aunque PostgreSQL esté detenido, con la configuración del servidor cargada. El registro y la sincronización de cuenta sí consultan la base de datos.

El acceso a cuentas funciona mediante OAuth con Discord. Para habilitar el inicio de sesión en local, configura `DISCORD_CLIENT_ID` y `DISCORD_CLIENT_SECRET` en `apps/server/.env` y registra `http://localhost:3000/api/auth/callback/discord` como URL de redirección en el portal de desarrolladores de Discord.

## Programación real

El calendario carga datos de demostración cuando las fuentes están desactivadas. Para conectar una fuente de programación autorizada, configura `CALENDAR_FEED_URL` y, si corresponde, `CALENDAR_FEED_TOKEN`. La API externa debe devolver el mismo esquema JSON normalizado que produce el importador editorial. Para publicar un CSV desde la terminal, usa estos tres archivos dentro de un directorio.

| Archivo                 | Cabecera                                                                                  |
| ----------------------- | ----------------------------------------------------------------------------------------- |
| `teams.csv`             | `id,name,code,region`                                                                     |
| `competitions.csv`      | `id,name,region,type`                                                                     |
| `matches.csv`           | `id,competitionId,homeTeamId,awayTeamId,date,startTime,format,status,sourceUrl,streamUrl` |
| `events.csv` (opcional) | `id,competitionId,name,startDate,endDate,sourceUrl`                                       |

`type` admite `league`, `international` y `offseason`. `status` admite `scheduled`, `completed`, `postponed` y `cancelled`. Usa `AAAA-MM-DD` para el día de origen y una marca ISO en UTC terminada en `Z` para las horas confirmadas. Deja en blanco el horario, rival, formato o stream si falta ese dato. Cada serie y evento publicados requieren una URL de origen. Usa el mismo ID para corregir o aplazar una serie. En `teams.csv` puedes añadir `aliases` como última columna y separar los alias con `|`.

```powershell
Set-Location apps/server
bun run calendar:import ./datos-editoriales ./data/calendar.json
```

Para importar desde la web, configura `CALENDAR_EDITORIAL_PATH=./data/calendar.json` y `EDITORIAL_ADMIN_EMAIL` en el servidor. Entra con esa cuenta y abre [el panel editorial](http://localhost:3001/admin/calendar) para revisar la vista previa y publicar. El panel exige correo verificado en producción.

Una importación inválida conserva el archivo publicado. Por defecto, PostgreSQL mantiene la última versión válida de cada fuente, incluso después de reiniciar el servidor. Usa `CALENDAR_PERSISTENCE=memory` si la instancia debe conservarla solo durante el proceso en ejecución. La cobertura global de lanzamiento requiere verificar el inventario de ligas y conseguir fuentes autorizadas para cada competición.

## Autenticación OAuth

El inicio de sesión se gestiona únicamente mediante OAuth con Discord.

1. Crea una aplicación en el portal de desarrolladores de Discord y añade la URL de redirección `<origen-del-backend>/api/auth/callback/discord` (`http://localhost:3000/api/auth/callback/discord` en desarrollo local).
2. Define `DISCORD_CLIENT_ID` y `DISCORD_CLIENT_SECRET` en `apps/server/.env`.

## Verificación

```powershell
bun run check:ci
bun run check-types
bun run test
bun run build
```

GitHub Actions ejecuta estas mismas comprobaciones en cada pull request y en cada cambio sobre `master`. En CI, la compilación web emplea una fuente variable con licencia OFL de sustitución y el trabajo de integración aplica las migraciones de Drizzle y ejecuta las pruebas de favoritos contra PostgreSQL definiendo `FAVORITES_TEST_DATABASE_URL`.
