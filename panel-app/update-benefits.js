/**
 * Script OPCIONAL para actualizar data/benefits.json automáticamente una vez por día.
 *
 * Requiere tu propia API key de Anthropic (se paga por uso, aparte de tu cuenta de Claude.ai):
 * https://console.anthropic.com
 *
 * Cómo correrlo automáticamente en Render:
 * 1. Creá un "Cron Job" nuevo en Render (no un Web Service) apuntando a este repo.
 * 2. Build command: npm install
 * 3. Command: node update-benefits.js
 * 4. Schedule: 0 9 * * *   (todos los días 9am UTC, ajustá a tu huso horario)
 * 5. Variable de entorno: ANTHROPIC_API_KEY=sk-ant-...
 *
 * OJO: esto pega el JSON directo en el mismo disco del Cron Job, que es distinto
 * al disco del Web Service. Para que el resultado llegue al sitio, lo más simple
 * es que este script actualice una fila en la base de datos compartida (Postgres),
 * no un archivo local. Este script deja el JSON en /tmp como ejemplo de la llamada;
 * adaptalo para que escriba a tu base de datos en vez de a un archivo si separás
 * el cron del web service.
 */

require('dotenv').config();
const fs = require('fs');
const path = require('path');

const SCHEMA_HINT = fs.readFileSync(path.join(__dirname, 'data/benefits.json'), 'utf-8');

async function main() {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    console.error('Falta ANTHROPIC_API_KEY en el entorno.');
    process.exit(1);
  }

  const prompt = `Buscá en la web los beneficios y descuentos VIGENTES HOY (fecha actual) de estas billeteras virtuales argentinas: Mercado Pago, Cuenta DNI, Brubank, Personal Pay, MODO, Lemon; y de estas apps de consumo: YPF, Shell, Coto, ChangoMás, Día, McDonald's, Mostaza.

Devolvé SOLO un JSON válido, sin texto adicional, con exactamente esta forma (mismo formato que este ejemplo, pero con los datos actualizados a hoy):

${SCHEMA_HINT}

Reglas:
- "days": array de números 0=domingo a 6=sábado, o [-1] si es todos los días.
- "pct": número (el % de descuento) o null si no es un descuento porcentual (ej. cuotas sin interés).
- Si no encontrás datos confiables para una marca, dejá su array "benefits" vacío en vez de inventar.`;

  const response = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': apiKey,
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify({
      model: 'claude-sonnet-4-6',
      max_tokens: 4000,
      messages: [{ role: 'user', content: prompt }],
      tools: [{ type: 'web_search_20250305', name: 'web_search' }],
    }),
  });

  const data = await response.json();
  const textBlocks = (data.content || []).filter(b => b.type === 'text').map(b => b.text);
  const fullText = textBlocks.join('\n').trim();

  const cleaned = fullText.replace(/```json|```/g, '').trim();

  let parsed;
  try {
    parsed = JSON.parse(cleaned);
  } catch (e) {
    console.error('No se pudo parsear la respuesta como JSON. Respuesta cruda:');
    console.error(fullText);
    process.exit(1);
  }

  parsed.updated_at = new Date().toISOString().slice(0, 10);
  fs.writeFileSync(path.join(__dirname, 'data/benefits.json'), JSON.stringify(parsed, null, 2));
  console.log('benefits.json actualizado:', parsed.updated_at);
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
