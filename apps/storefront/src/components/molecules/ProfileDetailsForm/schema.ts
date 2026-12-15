import { z } from "zod"

// Registro simple: sólo el nombre es obligatorio. Apellidos y teléfono son
// opcionales (el teléfono, si se escribe, debe tener al menos 10 dígitos).
export const profileDetailsSchema = z.object({
  firstName: z.string().trim().min(1, "Escribe tu nombre").max(80, "Máximo 80 caracteres"),
  lastName: z.string().trim().max(80, "Máximo 80 caracteres"),
  phone: z
    .string()
    .trim()
    .refine((v) => v === "" || v.replace(/\D/g, "").length >= 10, "Escribe un teléfono de 10 dígitos"),
  email: z.string(),
})

export type ProfileDetailsFormData = z.infer<typeof profileDetailsSchema>
