// Envío por WhatsApp Business Platform (Cloud API de Meta).
// Variables: WHATSAPP_TOKEN, WHATSAPP_PHONE_NUMBER_ID y, opcionales, WHATSAPP_PLANTILLA_CODIGO
// (por defecto "codigo_ingreso", categoría Autenticación) y WHATSAPP_IDIOMA (por defecto "es").
const VERSION = 'v21.0';

export const whatsappConfigurado = () => Boolean(process.env.WHATSAPP_TOKEN && process.env.WHATSAPP_PHONE_NUMBER_ID);

export async function enviarCodigo(e164, codigo) {
  const plantilla = process.env.WHATSAPP_PLANTILLA_CODIGO || 'codigo_ingreso';
  const idioma = process.env.WHATSAPP_IDIOMA || 'es';
  const r = await fetch(`https://graph.facebook.com/${VERSION}/${process.env.WHATSAPP_PHONE_NUMBER_ID}/messages`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${process.env.WHATSAPP_TOKEN}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      messaging_product: 'whatsapp',
      to: e164.replace('+', ''),
      type: 'template',
      template: {
        name: plantilla,
        language: { code: idioma },
        components: [
          { type: 'body', parameters: [{ type: 'text', text: codigo }] },
          { type: 'button', sub_type: 'url', index: '0', parameters: [{ type: 'text', text: codigo }] }
        ]
      }
    })
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(`WhatsApp ${r.status}: ${j?.error?.message || 'error'}`);
  return j?.messages?.[0]?.id || null;
}
