import { z } from 'zod/v4'

export const passwordSchema = z.string().trim().min(8, 'Le mot de passe doit faire au minimum 8 caratères.')

export const changePasswordSchema = z.object({
  oldPassword: passwordSchema,
  newPassword: passwordSchema
}).refine(obj => obj.oldPassword !== obj.newPassword, {
  path: ['newPassword'],
  message: 'Le nouveau et l\'ancien mot de passe doivent être différent.'
})
