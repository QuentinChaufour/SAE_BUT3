import { z } from 'zod/v4'

export const studentIdSchema = z.string().trim().nonempty('Le numéro étudiant est requis.').max(10, 'Le numéro étudiant ne peut pas dépasser 10 caractères.')

export const studentSchema = z.object({
  numEtu: studentIdSchema,
  nom: z.string().trim().nonempty('Le nom est requis.').max(100, 'Le nom ne peut pas dépasser 100 caractères.'),
  prenom: z.string().trim().nonempty('Le prénom est requis.').max(50, 'Le prénom ne peut pas dépasser 50 caractères.'),
  email: z.union([
    z.email('L\'email doit être valide.').max(100),
    z.literal('')
  ]).optional().nullable().transform(email => email === '' ? undefined : email)
})

export const studentWithFormationSchema = studentSchema.extend({
  idFormation: z.number({ error: 'La formation est requise.' }).int().positive('La formation doit être un nombre positif.')
})
