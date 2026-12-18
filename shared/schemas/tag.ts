import { z } from 'zod/v4'

export const idTagSchema = z.coerce.number().int().positive().optional()

export const nomTagSchema = z.string().min(1).max(100)
