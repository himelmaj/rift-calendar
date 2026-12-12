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

`AUTH_MODE=email` habilita el acceso temporal por correo y contraseña. En local puedes registrar una cuenta sin configurar el envío de correo. Para producción, configura HTTPS, `AUTH_EMAIL_FROM` y `AUTH_EMAIL_API_KEY` de Resend para verificación y recuperación.

## Programación real

El calendario carga datos de demostración cuando las fuentes están desactivadas. Para conectar una fuente de programación autorizada, configura `CALENDAR_FEED_URL` y, si corresponde, `CALENDAR_FEED_TOKEN`. La API externa debe devolver el mismo esquema JSON normalizado que produce el importador editorial. Para publicar un CSV desde la terminal, usa estos tres archivos dentro de un directorio.

| Archivo | Cabecera |
| --- | --- |
| `teams.csv` | `id,name,code,region` |
| `competitions.csv` | `id,name,region,type` |
| `matches.csv` | `id,competitionId,homeTeamId,awayTeamId,date,startTime,format,status,sourceUrl,streamUrl` |
| `events.csv` (opcional) | `id,competitionId,name,startDate,endDate,sourceUrl` |

`type` admite `league`, `international` y `offseason`. `status` admite `scheduled`, `completed`, `postponed` y `cancelled`. Usa `AAAA-MM-DD` para el día de origen y una marca ISO en UTC terminada en `Z` para las horas confirmadas. Deja en blanco el horario, rival, formato o stream si falta ese dato. Cada serie y evento publicados requieren una URL de origen. Usa el mismo ID para corregir o aplazar una serie. En `teams.csv` puedes añadir `aliases` como última columna y separar los alias con `|`.

```powershell
Set-Location apps/server
bun run calendar:import ./datos-editoriales ./data/calendar.json
```

Para importar desde la web, configura `CALENDAR_EDITORIAL_PATH=./data/calendar.json` y `EDITORIAL_ADMIN_EMAIL` en el servidor. Entra con esa cuenta y abre [el panel editorial](http://localhost:3001/admin/calendar) para revisar la vista previa y publicar. El panel exige correo verificado en producción.

Una importación inválida conserva el archivo publicado. Por defecto, PostgreSQL mantiene la última versión válida de cada fuente, incluso después de reiniciar el servidor. Usa `CALENDAR_PERSISTENCE=memory` si la instancia debe conservarla solo durante el proceso en ejecución. La cobertura global de lanzamiento requiere verificar el inventario de ligas y conseguir fuentes autorizadas para cada competición.

## Paso a Riot Sign On

1. Solicita aprobación a Riot y registra la URL de retorno `<origen-del-backend>/api/auth/callback/riot`. Configura `RIOT_CLIENT_ID`, `RIOT_CLIENT_SECRET` y `RIOT_OIDC_DISCOVERY_URL` según la información del cliente aprobado. Verifica los datos de perfil y el inicio de sesión en un entorno de prueba antes de habilitar el proveedor.
2. Usa `AUTH_MODE=link-riot` y anuncia la fecha de cambio. Los usuarios existentes entran con su contraseña y vinculan Riot desde su cuenta. Al vincular conservan su usuario y sus favoritos.
3. En la fecha anunciada, detén el backend, configura `AUTH_MODE=riot` y ejecuta el corte. El comando revoca todas las sesiones y elimina las credenciales de contraseña. Reinicia el servidor y comprueba el acceso exclusivo con Riot. Las cuentas sin vincular dejan de poder acceder en ese momento.

```powershell
bun --filter server auth:riot-cutover --confirm
```

## Verificación

```powershell
bun run check-types
bun run build
bunx biome check apps/web/src/components/calendar.tsx apps/web/src/lib/calendar-dates.ts apps/web/src/lib/use-favorites.ts apps/server/src/calendar.ts packages/api/src/routers/calendar.ts
npx react-doctor@latest apps/web --no-telemetry
```
