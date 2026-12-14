import { z } from 'zod';

// Registro simplificado (dic 2026): 4 datos (nombre, correo, WhatsApp y
// contraseña). Antes eran nombre y apellidos por separado y una contraseña con
// mayúscula, minúscula, número y símbolo: mucha gente se rendía ahí.
export const registerFormSchema = z.object({
  nombre: z
    .string()
    .transform((v) => v.trim().replace(/\s+/g, ' '))
    .pipe(
      z
        .string()
        .nonempty('Escribe tu nombre')
        .regex(/\p{L}/u, 'Escribe tu nombre')
        .max(80, 'Máximo 80 caracteres')
    ),
  email: z
    .string()
    .nonempty('Escribe tu correo')
    .email('Revisa tu correo')
    .max(60, 'Máximo 60 caracteres'),
  password: z
    .string()
    .nonempty('Escribe una contraseña')
    .min(8, 'Al menos 8 caracteres')
    .max(64, 'Máximo 64 caracteres'),
  // Lada del país (+52 México, +1 EE. UU./Canadá...) y el número, por separado
  lada: z.string().regex(/^\+\d{1,4}$/, 'Elige el país'),
  phone: z
    .string()
    .transform((v) => v.replace(/[\s()-]/g, ''))
    .pipe(
      z
        .string()
        .regex(/^\d+$/, 'Solo números, sin la lada')
        .min(7, 'Escribe tu teléfono')
        .max(15, 'Máximo 15 dígitos')
    )
}).superRefine((d, ctx) => {
  // Longitud exacta donde es fija: México y +1 (EE. UU., Canadá, RD) 10; España 9
  const exacto: Record<string, number> = { '+52': 10, '+1': 10, '+34': 9 };
  const n = exacto[d.lada];
  if (n && d.phone.length !== n) ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['phone'], message: `Debe tener ${n} dígitos` });
});

export type RegisterFormData = z.infer<typeof registerFormSchema>;

/** «Juan Pérez López» → nombre «Juan», apellidos «Pérez López». Una sola palabra: sin apellidos. */
export function separarNombre(completo: string): { first_name: string; last_name: string } {
  const partes = completo.trim().split(/\s+/).filter(Boolean);
  return { first_name: partes[0] || '', last_name: partes.slice(1).join(' ') };
}
