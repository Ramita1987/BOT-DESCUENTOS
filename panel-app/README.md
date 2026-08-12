# Panel de Beneficios — con login y suscripción manual

Web con: registro/login de usuarios, panel de beneficios por billetera y por app de consumo (filtrable por día), paywall que muestra solo una vista de muestra a quien no pagó, y un panel de admin para activarte manualmente a los usuarios que ya transfirieron.

## Correrlo local

```bash
npm install
cp .env.example .env   # completá SESSION_SECRET, ADMIN_EMAIL, ADMIN_PASSWORD
npm start
```
Entrá a `http://localhost:3000`. El usuario definido en `ADMIN_EMAIL`/`ADMIN_PASSWORD` se crea solo al arrancar, ya activado y como admin.

## Deploy en Render (Web Service)

1. Subí esta carpeta a un repo de GitHub.
2. En Render: **New > Web Service**, conectá el repo.
3. Build command: `npm install`
4. Start command: `npm start`
5. Variables de entorno (Render > Environment):
   - `SESSION_SECRET`: cualquier string largo random.
   - `ADMIN_EMAIL` / `ADMIN_PASSWORD`: tu login de admin.
6. **Importante — persistencia:** el plan free de Render borra el disco en cada deploy. Esto significa que `db.sqlite` (usuarios) se pierde cada vez que redeployás. Para producción real:
   - Opción simple: agregá un **Disk** pago en Render (Settings > Disks), montalo por ejemplo en `/var/data`, y seteá `DB_PATH=/var/data/db.sqlite`.
   - Opción más robusta: migrar de SQLite a Postgres (Render tiene Postgres administrado). Si querés, en otra conversación armamos esa migración — el código de `db.js` está aislado justamente para poder cambiarlo sin tocar el resto.

## Cómo se activa un usuario

1. El usuario se registra gratis en `/register`.
2. Ve el dashboard pero con **datos recortados** (paywall) y el alias/CBU que pusiste en `public/dashboard.html` (buscá `TU-ALIAS-ACA`, `TU-CBU-ACA` y reemplazalos).
3. Te transfiere y te avisa (WhatsApp, mail, lo que uses).
4. Entrás a `/admin` con tu usuario admin, lo buscás y tocás "Activar".
5. Ya ve todo el contenido.

## Actualizar los beneficios

Por ahora `data/benefits.json` es un archivo estático que edito yo (Claude) cuando me pedís "actualizá los beneficios" — te dejo el archivo nuevo y lo subís al repo.

Si querés que se actualice **solo, una vez por día**, dejé armado `update-benefits.js`, que usa la API de Anthropic (con tu propia API key, se paga aparte de tu cuenta de Claude.ai — ver https://console.anthropic.com) para volver a buscar y regenerar el JSON. Lo podés programar como **Render Cron Job** (instrucciones dentro del archivo). Ojo con el punto de persistencia: si el cron corre en un servicio separado del web service, lo mejor es que en vez de escribir un archivo, escriba directamente a la base de datos — avisame si querés que lo adapte.

---

## La parte de negocio (cobrar una suscripción en Argentina)

Esto no es asesoramiento legal ni contable — son puntos a resolver con un contador/abogado antes de cobrar en serio, pero para que sepas qué buscar:

- **Monotributo:** si vas a facturar regularmente por un servicio (acceso a la web), en Argentina generalmente corresponde inscribirte como monotributista y emitir factura (categoría según tus ingresos anuales estimados). AFIP tiene un simulador de categorías.
- **Términos y condiciones / política de privacidad:** al pedir email y contraseña ya estás manejando datos personales — conviene tener un texto claro de qué hacés con esos datos (Ley 25.326 de Protección de Datos Personales).
- **Disclaimer sobre los datos:** como armamos, los beneficios cambian todo el tiempo y los relevás vos o un script — convendría un texto tipo "la información es orientativa, verificá siempre en la app oficial antes de pagar" para cubrirte si algún dato queda desactualizado.
- **Precio:** para referencia, en Argentina apps de cashback/cupones similares suelen cobrar entre $2.000 y $6.000/mes. Con transferencia manual, arrancar con un precio bajo tiene sentido mientras validás si la gente realmente paga por esto — podés subirlo después.
- **Mercado Pago automático (a futuro):** cuando quieras dejar de activar a mano, Mercado Pago tiene "Suscripciones" (cobro recurrente) con una API bastante simple de integrar — te lo armo cuando llegue el momento.

## Estructura del proyecto

```
server.js           → rutas, auth, paywall
db.js                → usuarios (SQLite)
data/benefits.json    → los datos de beneficios (lo edito yo o el script)
update-benefits.js    → script opcional de actualización automática vía API de Anthropic
public/
  login.html
  register.html
  dashboard.html       → el panel en sí
  admin.html            → activar/desactivar usuarios
  style.css
```
