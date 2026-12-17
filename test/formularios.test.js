import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as f from '../lib/formularios.js';

test('WhatsApp a formato E.164', () => {
  assert.equal(f.whatsappE164('0981 123 456'), '+595981123456');
  assert.equal(f.whatsappE164('981123456'), '+595981123456');
  assert.equal(f.whatsappE164('+595 981 123 456'), '+595981123456');
  assert.throws(() => f.whatsappE164('123'));
});
test('montos y monedas de la maqueta', () => {
  assert.equal(f.monto('180.000'), 180000);
  assert.equal(f.monto(''), null);
  assert.equal(f.moneda('Gs.'), 'PYG');
  assert.equal(f.moneda('USD'), 'USD');
});
test('operación, dormitorios y frecuencia', () => {
  assert.equal(f.operacion('comprar'), 'venta');
  assert.equal(f.operacion('alquilar'), 'alquiler');
  assert.equal(f.entero('4+'), 4);
  assert.equal(f.frecuencia('instante'), 'inmediata');
  assert.equal(f.frecuencia('diario'), 'diaria');
});
