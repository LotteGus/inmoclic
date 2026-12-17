// Alta o actualización del usuario cuando deja su WhatsApp al final de un formulario.
export async function usuarioPorWhatsapp(tx, { whatsapp, nombre = null, email = null, canal_contacto = null, frecuencia_resumen = null }) {
  // El correo es único: si ya lo usa otra cuenta (otro número), no se guarda en esta en vez de fallar.
  if (email) {
    const [otro] = await tx`SELECT 1 FROM usuarios WHERE email = ${email} AND whatsapp <> ${whatsapp}`;
    if (otro) email = null;
  }
  const [u] = await tx`
    INSERT INTO usuarios (whatsapp, nombre, email, canal_contacto, frecuencia_resumen)
    VALUES (${whatsapp}, ${nombre}, ${email}, ${canal_contacto}, ${frecuencia_resumen || 'inmediata'})
    ON CONFLICT (whatsapp) DO UPDATE SET
      nombre = coalesce(EXCLUDED.nombre, usuarios.nombre),
      email = coalesce(usuarios.email, EXCLUDED.email),
      canal_contacto = coalesce(EXCLUDED.canal_contacto, usuarios.canal_contacto),
      frecuencia_resumen = CASE WHEN ${frecuencia_resumen}::frecuencia IS NULL THEN usuarios.frecuencia_resumen ELSE EXCLUDED.frecuencia_resumen END,
      borrado_en = NULL
    RETURNING id`;
  return u.id;
}

export async function registrarConsentimiento(tx, usuarioId, origen) {
  await tx`
    INSERT INTO consentimientos (usuario_id, canal, origen)
    VALUES (${usuarioId}, 'whatsapp', ${origen})
    ON CONFLICT (usuario_id, canal) WHERE revocado_en IS NULL DO NOTHING`;
}
