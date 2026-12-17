// Traduce los campos de los formularios de la web (nombres y valores tal como los muestra la maqueta)
// a los valores del esquema de base de datos.
import { HttpError } from './db.js';

export function normalizar(t) {
  return String(t ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase();
}

export function whatsappE164(valor) {
  let d = String(valor ?? '').replace(/[^\d+]/g, '');
  if (d.startsWith('+')) d = d.slice(1);
  else if (d.startsWith('00')) d = d.slice(2);
  else if (d.startsWith('0')) d = '595' + d.slice(1);          // 0981 123 456
  else if (/^9\d{8}$/.test(d)) d = '595' + d;                   // 981 123 456
  const e164 = '+' + d;
  if (!/^\+[1-9][0-9]{7,14}$/.test(e164)) throw new HttpError(422, 'Revisá el número de WhatsApp. Ejemplo: +595 981 123 456.');
  return e164;
}

export function monto(valor) {
  if (valor == null || valor === '') return null;
  const n = Number(String(valor).replace(/[^\d]/g, ''));
  return Number.isFinite(n) && n > 0 ? n : null;
}

export function moneda(valor, porDefecto = 'PYG') {
  const v = normalizar(valor);
  if (v === 'usd' || v === 'us$' || v === 'u$s') return 'USD';
  if (v.startsWith('gs') || v === 'pyg' || v === '₲') return 'PYG';
  return porDefecto;
}

export function operacion(valor) {
  const v = normalizar(valor);
  if (v === 'comprar' || v === 'compra' || v === 'venta') return 'venta';
  if (v === 'alquilar' || v === 'alquiler') return 'alquiler';
  throw new HttpError(422, 'Falta elegir si es compra o alquiler.');
}

export function entero(valor) {
  if (valor == null || valor === '') return null;
  const n = parseInt(String(valor).replace(/[^\d]/g, ''), 10);
  return Number.isFinite(n) ? n : null;
}

export function lista(valor) {
  if (valor == null || valor === '') return [];
  return [].concat(valor).map(String);
}

export function frecuencia(valor) {
  const v = normalizar(valor);
  if (v.startsWith('diari')) return 'diaria';
  if (v.startsWith('seman')) return 'semanal';
  return 'inmediata';
}

export function fecha(valor) {
  return /^\d{4}-\d{2}-\d{2}$/.test(String(valor ?? '')) ? valor : null;
}

export function texto(valor, max = 2000) {
  if (valor == null) return null;
  const t = String(valor).trim();
  return t ? t.slice(0, max) : null;
}

export function exigirConsentimiento(contacto) {
  if (!contacto || !contacto.consentimiento) {
    throw new HttpError(422, 'Para avisarte por WhatsApp necesitamos que aceptes recibir mensajes.');
  }
}
