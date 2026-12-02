import { describe, it, expect, vi, beforeEach } from 'vitest'
import type { H3Event } from 'h3'

import { prisma } from '~~/server/utils/prisma'
import UserRole from '~~/shared/types/role'

vi.mock('~~/server/utils/prisma', () => ({
  prisma: {
    $transaction: vi.fn(),
    rechercheStage: {
      create: vi.fn()
    },
    inscription: { count: vi.fn() },
    departementTagRecherche: { createMany: vi.fn() }
  }
}))

vi.stubGlobal('defineEventHandler', (handler: unknown) => handler)
vi.stubGlobal('defineRouteMeta', () => {})
vi.stubGlobal(
  'getValidatedRouterParams',
  async (event: H3Event, parse: (params: unknown) => unknown) => parse(event.context.params)
)
vi.stubGlobal(
  'readValidatedBody',
  async (event: H3Event, parse: (body: unknown) => unknown) => parse(event.context.body)
)
vi.stubGlobal('requireUserSession', async () => ({
  user: { role: UserRole.Student, numId: 'o123456789' }
}))

let handler: typeof import('~~/server/api/students/[numEtu]/search/index.post')['default']

const numEtu = 'o123456789'

describe('POST /api/students/[numEtu]/search', () => {
  beforeEach(async () => {
    vi.clearAllMocks()
    handler = (await import(
      '~~/server/api/students/[numEtu]/search/index.post'
    )).default
  })

  it('create a new search', async () => {
    const validBody = {
      titre: 'Stage Développeur Nuxt',
      description: 'Développement d’applications web',
      alternance: true,
      idInscription: 1,
      idEntreprise: 1,
      tags: [{ idTag: 4, nomTag: 'Java' }]
    }

    const mockCreatedRecord = {
      idRecherche: 10,
      numEtu,
      ...validBody,
      dateCreation: new Date(),
      dateDerniereModification: new Date()
    }

    vi.mocked(prisma.inscription.count).mockResolvedValue(1)
    vi.mocked(prisma.rechercheStage.create).mockResolvedValue(mockCreatedRecord as never)
    vi.mocked(prisma.departementTagRecherche.createMany).mockResolvedValue({ count: 1 } as never)
    vi.mocked(prisma.$transaction).mockImplementation(async (callback: (tx: typeof prisma) => unknown) => callback(prisma))

    const event = {
      context: {
        params: { numEtu },
        body: validBody
      }
    } as unknown as H3Event

    const response = await handler(event)

    expect(prisma.rechercheStage.create).toHaveBeenCalledTimes(1)
    expect(prisma.rechercheStage.create).toHaveBeenCalledWith({
      data: {
        titre: validBody.titre,
        description: validBody.description,
        alternance: validBody.alternance,
        idInscription: validBody.idInscription,
        idEntreprise: validBody.idEntreprise
      }
    })
    expect(prisma.departementTagRecherche.createMany).toHaveBeenCalledWith({
      data: [{ idTag: 4, idRecherche: mockCreatedRecord.idRecherche }],
      skipDuplicates: true
    })
    expect(response).toEqual(mockCreatedRecord)
  })

  it('reject request if invalid body', async () => {
    const invalidBody = {
      titre: '',
      alternance: false,
      idInscription: null,
      idEntreprise: null
    }

    const event = {
      context: {
        params: { numEtu },
        body: invalidBody
      }
    } as unknown as H3Event

    await expect(handler(event)).rejects.toThrow()

    expect(prisma.rechercheStage.create).not.toHaveBeenCalled()
  })

  it('reject request if invalid inscription', async () => {
    const validBody = {
      titre: 'Stage Développeur Nuxt',
      description: 'Développement d’applications web',
      alternance: true,
      idInscription: 999,
      idEntreprise: 1
    }

    vi.mocked(prisma.inscription.count).mockResolvedValue(0)

    const event = {
      context: {
        params: { numEtu },
        body: validBody
      }
    } as unknown as H3Event

    await expect(handler(event)).rejects.toThrow('Le numéro d\'inscription est invalide pour cet étudiant.')
    expect(prisma.rechercheStage.create).not.toHaveBeenCalled()
  })
})
