import { beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  findManyStage: vi.fn(),
  countStage: vi.fn(),
  getQuery: vi.fn()
}))

vi.mock('~~/server/utils/prisma', () => ({
  prisma: {
    stage: {
      findMany: mocks.findManyStage,
      count: mocks.countStage
    }
  }
}))

vi.stubGlobal('defineEventHandler', (handler: unknown) => handler)
vi.stubGlobal('getQuery', mocks.getQuery)
vi.stubGlobal(
  'createError',
  (error: { statusCode: number, statusMessage: string }) =>
    Object.assign(new Error(error.statusMessage), error)
)

describe('GET /api/etu/etu-list', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.getQuery.mockReturnValue({ page: '1' })
    mocks.findManyStage.mockResolvedValue([
      { idStage: 1, numEtu: 'E001' },
      { idStage: 2, numEtu: 'E002' }
    ])
    mocks.countStage.mockResolvedValue(42)
  })

  it('charge la première page avec les relations nécessaires', async () => {
    const handler = (await import('~~/server/api/etu/etu-list.get')).default

    await expect(handler({} as Parameters<typeof handler>[0])).resolves.toEqual({
      listStage: [
        { idStage: 1, numEtu: 'E001' },
        { idStage: 2, numEtu: 'E002' }
      ],
      total: 42
    })

    expect(mocks.findManyStage).toHaveBeenCalledWith(expect.objectContaining({
      skip: 0,
      take: 20,
      include: {
        TuteurEntreprise: {
          include: { Entreprise: true }
        },
        Enseignant: true,
        Inscription: {
          include: { Etudiant: true }
        }
      }
    }))
    expect(mocks.countStage).toHaveBeenCalledOnce()
  })

  it('charge la deuxième page à partir du vingt-et-unième stage', async () => {
    mocks.getQuery.mockReturnValue({ page: '2' })

    const handler = (await import('~~/server/api/etu/etu-list.get')).default

    await handler({} as Parameters<typeof handler>[0])

    expect(mocks.findManyStage).toHaveBeenCalledWith(expect.objectContaining({
      skip: 20,
      take: 20
    }))
  })

  it('utilise la page 1 lorsque le paramètre page est absent', async () => {
    mocks.getQuery.mockReturnValue({})

    const handler = (await import('~~/server/api/etu/etu-list.get')).default

    await handler({} as Parameters<typeof handler>[0])

    expect(mocks.findManyStage).toHaveBeenCalledWith(expect.objectContaining({
      skip: 0,
      take: 20
    }))
  })

  it('renvoie une liste vide avec le total réel', async () => {
    mocks.findManyStage.mockResolvedValue([])
    mocks.countStage.mockResolvedValue(0)

    const handler = (await import('~~/server/api/etu/etu-list.get')).default

    await expect(handler({} as Parameters<typeof handler>[0])).resolves.toEqual({
      listStage: [],
      total: 0
    })
  })

  it('rejette la requête si findMany ne retourne pas de liste', async () => {
    mocks.findManyStage.mockResolvedValue(null)

    const handler = (await import('~~/server/api/etu/etu-list.get')).default

    await expect(handler({} as Parameters<typeof handler>[0])).rejects.toMatchObject({
      statusCode: 404,
      statusMessage: 'Stage not found'
    })
    expect(mocks.countStage).not.toHaveBeenCalled()
  })

  it('compte le nombre total même lorsque le nombre de résultats est inférieur à 20', async () => {
    mocks.findManyStage.mockResolvedValue([{ idStage: 1, numEtu: 'E001' }])
    mocks.countStage.mockResolvedValue(21)

    const handler = (await import('~~/server/api/etu/etu-list.get')).default

    await expect(handler({} as Parameters<typeof handler>[0])).resolves.toEqual({
      listStage: [{ idStage: 1, numEtu: 'E001' }],
      total: 21
    })
  })
})
