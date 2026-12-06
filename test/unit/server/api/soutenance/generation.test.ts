import { beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  query: {} as Record<string, unknown>,
  transaction: vi.fn(),
  tx: {
    salle: {
      findUnique: vi.fn()
    },
    stage: {
      findMany: vi.fn()
    },
    soutenance: {
      create: vi.fn()
    }
  }
}))

vi.mock('~~/server/utils/prisma', () => ({
  prisma: {
    $transaction: mocks.transaction
  }
}))

vi.stubGlobal('defineEventHandler', (handler: unknown) => handler)
vi.stubGlobal('getQuery', () => mocks.query)
vi.stubGlobal(
  'createError',
  (error: { statusCode: number, statusMessage: string }) =>
    Object.assign(new Error(error.statusMessage), error)
)

describe('GET /api/soutenance/generation', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.query = {
      departement: 'Informatique',
      formation: 'BUT3',
      curent_year: '2026-2027',
      start: '2026-12-01',
      end: '2026-12-02',
      duree_creneau: '30',
      duree_soutenance: '20',
      salle: '5'
    }
    mocks.tx.salle.findUnique.mockResolvedValue({ idSalle: 5 })
    mocks.tx.stage.findMany.mockResolvedValue([
      { idStage: 11 },
      { idStage: 12 }
    ])
    mocks.tx.soutenance.create.mockImplementation(
      async (args: { data: Record<string, unknown> }) => ({
        ...args.data,
        SoutenanceStage: [{
          Stage: {
            Inscription: {
              Etudiant: {}
            }
          }
        }]
      })
    )
    mocks.transaction.mockImplementation(
      async (callback: (tx: typeof mocks.tx) => Promise<unknown>) =>
        callback(mocks.tx)
    )
  })

  it('creates one timed soutenance for each stage not already planned', async () => {
    const handler = (await import('~~/server/api/soutenance/generation')).default

    await expect(handler({})).resolves.toMatchObject({
      created: 2,
      soutenances: [
        {
          dateDebut: new Date('2026-12-01T08:00:00.000Z'),
          dateFin: new Date('2026-12-01T08:20:00.000Z'),
          annee: '2026-2027',
          idSalle: 5
        },
        {
          dateDebut: new Date('2026-12-01T08:30:00.000Z'),
          dateFin: new Date('2026-12-01T08:50:00.000Z'),
          annee: '2026-2027',
          idSalle: 5
        }
      ]
    })

    expect(mocks.tx.stage.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          SoutenanceStage: { none: {} }
        }),
        orderBy: { idStage: 'asc' }
      })
    )
    expect(mocks.tx.soutenance.create).toHaveBeenCalledTimes(2)
    expect(mocks.transaction).toHaveBeenCalledWith(
      expect.any(Function),
      { isolationLevel: 'Serializable' }
    )
    expect(mocks.tx.soutenance.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          SoutenanceStage: {
            create: { idStage: 11 }
          }
        })
      })
    )
  })

  it('rejects a soutenance duration longer than its slot', async () => {
    mocks.query.duree_soutenance = '31'
    const handler = (await import('~~/server/api/soutenance/generation')).default

    await expect(handler({})).rejects.toMatchObject({
      statusCode: 400,
      statusMessage: 'duree_soutenance ne peut pas dépasser duree_creneau'
    })

    expect(mocks.transaction).not.toHaveBeenCalled()
  })

  it.each([
    {
      name: 'missing required query values',
      query: { departement: '' },
      statusCode: 400,
      statusMessage: 'departement, formation et curent_year sont requis'
    },
    {
      name: 'an invalid date format',
      query: { start: '2026/12/01' },
      statusCode: 400,
      statusMessage: 'start et end doivent être des dates valides (YYYY-MM-DD) et start doit précéder end'
    },
    {
      name: 'a nonexistent calendar date',
      query: { start: '2026-02-30' },
      statusCode: 400,
      statusMessage: 'start et end doivent être des dates valides (YYYY-MM-DD) et start doit précéder end'
    },
    {
      name: 'an invalid positive integer',
      query: { salle: 'abc' },
      statusCode: 400,
      statusMessage: 'salle, duree_creneau et duree_soutenance doivent être des entiers positifs'
    }
  ])('rejects $name', async ({ query, statusCode, statusMessage }) => {
    Object.assign(mocks.query, query)
    const handler = (await import('~~/server/api/soutenance/generation')).default

    await expect(handler({})).rejects.toMatchObject({
      statusCode,
      statusMessage
    })

    expect(mocks.transaction).not.toHaveBeenCalled()
  })

  it('rejects a zero value for a positive integer query parameter', async () => {
    mocks.query.salle = '0'
    const handler = (await import('~~/server/api/soutenance/generation')).default

    await expect(handler({})).rejects.toMatchObject({
      statusCode: 400,
      statusMessage: 'salle, duree_creneau et duree_soutenance doivent être des entiers positifs'
    })

    expect(mocks.transaction).not.toHaveBeenCalled()
  })

  it('rejects a slot duration that cannot fit between 8h and midnight', async () => {
    mocks.query.duree_creneau = '961'
    mocks.query.duree_soutenance = '961'
    const handler = (await import('~~/server/api/soutenance/generation')).default

    await expect(handler({})).rejects.toMatchObject({
      statusCode: 400,
      statusMessage: 'duree_creneau ne permet aucun créneau entre 8h et minuit'
    })

    expect(mocks.transaction).not.toHaveBeenCalled()
  })

  it('rejects generation when the selected room does not exist', async () => {
    mocks.tx.salle.findUnique.mockResolvedValue(null)
    const handler = (await import('~~/server/api/soutenance/generation')).default

    await expect(handler({})).rejects.toMatchObject({
      statusCode: 404,
      statusMessage: 'Salle introuvable'
    })

    expect(mocks.tx.stage.findMany).not.toHaveBeenCalled()
  })

  it('rejects a date range without enough slots before creating records', async () => {
    mocks.query.end = '2026-12-01'
    mocks.query.duree_creneau = '960'
    mocks.query.duree_soutenance = '960'
    const handler = (await import('~~/server/api/soutenance/generation')).default

    await expect(handler({})).rejects.toMatchObject({
      statusCode: 400,
      statusMessage: 'La période sélectionnée ne contient pas assez de créneaux pour tous les stages'
    })

    expect(mocks.tx.soutenance.create).not.toHaveBeenCalled()
  })

  it('starts a new day at 8h when the daily slots are full', async () => {
    mocks.query.duree_creneau = '960'
    mocks.query.duree_soutenance = '960'
    const handler = (await import('~~/server/api/soutenance/generation')).default

    await handler({})

    expect(mocks.tx.soutenance.create).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({
        data: expect.objectContaining({
          dateDebut: new Date('2026-12-02T08:00:00.000Z')
        })
      })
    )
  })
})
