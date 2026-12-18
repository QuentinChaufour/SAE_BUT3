import { beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  params: {} as Record<string, unknown>,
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
vi.stubGlobal('defineRouteMeta', () => {})
vi.stubGlobal(
  'getValidatedRouterParams',
  async (
    event: { context: { params?: unknown } },
    parse: (params: unknown) => unknown
  ) => parse(event.context.params ?? mocks.params)
)
vi.stubGlobal(
  'createError',
  (error: { statusCode: number, statusMessage: string }) =>
    Object.assign(new Error(error.statusMessage), error)
)

vi.mock('~~/server/utils/middleware', () => ({
  checkAuthWithDepartmentsCheck: vi.fn()
}))

describe('GET /api/soutenance/generation', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.params = {
      departementId: '7',
      formationId: 3,
      currentYear: '2026-2027',
      start: '2026-12-01',
      end: '2026-12-02',
      durationSlot: 30,
      presentationDuration: 20,
      roomId: 5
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

  function createEvent() {
    return { context: { params: mocks.params } }
  }

  it('creates one timed soutenance for each stage not already planned', async () => {
    const handler = (await import('~~/server/api/soutenance/generation.post')).default

    await expect(handler(createEvent())).resolves.toMatchObject({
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
        where: {
          Inscription: {
            is: {
              annee: '2026-2027',
              Formation: {
                is: {
                  idFormation: 3,
                  Departement: { idDepartement: 7 }
                }
              }
            }
          },
          SoutenanceStage: { none: {} }
        },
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
    mocks.params.presentationDuration = 31
    const handler = (await import('~~/server/api/soutenance/generation.post')).default

    await expect(handler(createEvent())).rejects.toMatchObject({
      statusCode: 400,
      statusMessage: 'presentationDuration must be less than or equal to durationSlot'
    })

    expect(mocks.transaction).not.toHaveBeenCalled()
  })

  it('rejects a date range that ends before it starts', async () => {
    mocks.params.start = '2026-12-02'
    mocks.params.end = '2026-12-01'
    const handler = (await import('~~/server/api/soutenance/generation.post')).default

    await expect(handler(createEvent())).rejects.toMatchObject({
      statusCode: 400,
      statusMessage: 'start must be before or equal to end'
    })

    expect(mocks.transaction).not.toHaveBeenCalled()
  })

  it.each([
    {
      name: 'missing required query values',
      params: { currentYear: undefined }
    },
    {
      name: 'an invalid date format',
      params: { start: '2026/12/01' }
    },
    {
      name: 'a nonexistent calendar date',
      params: { start: '2026-02-30' }
    },
    {
      name: 'an invalid positive integer',
      params: { roomId: 0 }
    }
  ])('rejects $name', async ({ params }) => {
    Object.assign(mocks.params, params)
    const handler = (await import('~~/server/api/soutenance/generation.post')).default

    await expect(handler(createEvent())).rejects.toThrow()

    expect(mocks.transaction).not.toHaveBeenCalled()
  })

  it('rejects a zero value for a positive integer query parameter', async () => {
    mocks.params.roomId = 0
    const handler = (await import('~~/server/api/soutenance/generation.post')).default

    await expect(handler(createEvent())).rejects.toThrow()

    expect(mocks.transaction).not.toHaveBeenCalled()
  })

  it('rejects a slot duration that cannot fit between 8h and midnight', async () => {
    mocks.params.durationSlot = 1441
    mocks.params.presentationDuration = 1441
    const handler = (await import('~~/server/api/soutenance/generation.post')).default

    await expect(handler(createEvent())).rejects.toMatchObject({
      statusCode: 400,
      statusMessage: 'duration slot is too long for the day'
    })

    expect(mocks.transaction).not.toHaveBeenCalled()
  })

  it('rejects generation when the selected room does not exist', async () => {
    mocks.tx.salle.findUnique.mockResolvedValue(null)
    const handler = (await import('~~/server/api/soutenance/generation.post')).default

    await expect(handler(createEvent())).rejects.toMatchObject({
      statusCode: 404,
      statusMessage: 'Room not found'
    })

    expect(mocks.tx.stage.findMany).not.toHaveBeenCalled()
  })

  it('rejects a date range without enough slots before creating records', async () => {
    mocks.params.end = '2026-12-01'
    mocks.params.durationSlot = 960
    mocks.params.presentationDuration = 960
    const handler = (await import('~~/server/api/soutenance/generation.post')).default

    await expect(handler(createEvent())).rejects.toMatchObject({
      statusCode: 400,
      statusMessage: 'The selected period does not contain enough slots for all the stages'
    })

    expect(mocks.tx.soutenance.create).not.toHaveBeenCalled()
  })

  it('starts a new day at 8h when the daily slots are full', async () => {
    mocks.params.durationSlot = 960
    mocks.params.presentationDuration = 960
    const handler = (await import('~~/server/api/soutenance/generation.post')).default

    await handler(createEvent())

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
