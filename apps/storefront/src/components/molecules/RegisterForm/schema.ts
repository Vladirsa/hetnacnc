import { z } from 'zod';

export const registerFormSchema = z.object({
  firstName: z
    .string()
    .nonempty('Escribe tu nombre')
    .max(50, 'Máximo 50 caracteres'),
  lastName: z
    .string()
    .nonempty('Escribe tus apellidos')
    .max(50, 'Máximo 50 caracteres'),
  email: z
    .string()
    .nonempty('Escribe tu correo')
    .email('Revisa tu correo')
    .max(60, 'Máximo 60 caracteres'),
  password: z
    .string()
    .nonempty('Escribe una contraseña')
    .min(8, 'Al menos 8 caracteres')
    .regex(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[!@#$%^&*(),.?":{}|<>_\-+=\[\]\\\/~`])/, {
      message:
        'Debe tener una minúscula, una mayúscula, un número y un símbolo'
    })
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
