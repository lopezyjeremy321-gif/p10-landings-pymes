import { z } from 'zod';
import { createContactoHandler, line, multi, telefono, consentimiento } from '../lib/handler.js';

export const schema = z
  .object({
    nombre: line(2, 80),
    telefono,
    franja: z.enum(['manana', 'tarde', 'sabado']),
    motivo: multi(0, 300).optional(),
    consentimiento,
  })
  .strict();

export const resumen = (v) => `Solicitud de cita (demostración)\nNombre: ${v.nombre}\nTeléfono: ${v.telefono}\nFranja: ${v.franja}\nMotivo: ${v.motivo || '-'}`;

export default createContactoHandler({ landing: 'clinica', schema, resumen });
