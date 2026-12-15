import { describe, it, expect } from 'vitest'
import { studentIdSchema, studentSchema, studentWithFormationSchema } from '~~/shared/schemas/student'

describe('student', () => {
  it('check valid student id', async () => {
    const result = studentIdSchema.safeParse('o12345678')

    expect(result.success).toBe(true)
    expect(result.error).toBeUndefined()
  })

  it('check invalid student id', async () => {
    const result = studentIdSchema.safeParse('12345678901234567890345678')

    expect(result.success).toBe(false)
    expect(result.error).not.toBeNull()

    expect(result.error!.issues).toHaveLength(1)
    expect(result.error!.issues[0]?.message).toContain('Le numéro étudiant ne peut pas dépasser 10 caractères.')
  })

  it('check empty student id', async () => {
    const result = studentIdSchema.safeParse('')

    expect(result.success).toBe(false)
    expect(result.error).not.toBeNull()

    expect(result.error!.issues).toHaveLength(1)
    expect(result.error!.issues[0]?.message).toContain('Le numéro étudiant est requis.')
  })

  it('accepts an empty optional email', () => {
    const result = studentSchema.safeParse({
      numEtu: 'o12345678',
      nom: 'Nom',
      prenom: 'Prénom',
      email: ''
    })

    expect(result.success).toBe(true)
    expect(result.data.email).toBeUndefined()
  })

  it('reports a required formation when it is missing', () => {
    const result = studentWithFormationSchema.safeParse({
      numEtu: 'o12345678',
      nom: 'Nom',
      prenom: 'Prénom'
    })

    expect(result.success).toBe(false)
    expect(result.error?.issues[0]?.message).toBe('La formation est requise.')
  })
})
