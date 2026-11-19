import { z } from 'zod';
import { createContactoHandler, line, multi, telefono, consentimiento } from '../lib/handler.js';

export const schema = z
  .object({
    nombre: line(2, 80),
    telefono,
    area: z.enum(['familia', 'laboral', 'civil', 'inmobiliario', 'otra']),
    mensaje: multi(10, 800),
    consentimiento,
  })
  .strict();

export const resumen = (v) => `Solicitud de consulta (demostración)\nNombre: ${v.nombre}\nTeléfono: ${v.telefono}\nÁrea: ${v.area}\nMensaje: ${v.mensaje}`;

export default createContactoHandler({ landing: 'abogado', schema, resumen });
