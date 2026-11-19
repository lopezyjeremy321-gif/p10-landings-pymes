import { z } from 'zod';
import { createContactoHandler, line, telefono, consentimiento } from '../lib/handler.js';

export const schema = z
  .object({
    nombre: line(2, 80),
    telefono,
    matricula: z.string().trim().regex(/^[A-Za-z0-9 -]{4,10}$/),
    servicio: z.enum(['revision', 'frenos', 'aceite', 'diagnostico', 'otro']),
    consentimiento,
  })
  .strict();

export const resumen = (v) => `Solicitud de presupuesto (demostración)\nNombre: ${v.nombre}\nTeléfono: ${v.telefono}\nMatrícula: ${v.matricula}\nServicio: ${v.servicio}`;

export default createContactoHandler({ landing: 'taller', schema, resumen });
