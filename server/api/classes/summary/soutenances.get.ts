import { prisma } from '~~/server/utils/prisma'
import UserRole from '~~/shared/types/role'
import { checkAuthWithDepartmentsCheck } from '~~/server/utils/middleware'
import { departementIdSchema } from '~~/shared/schemas/departement'
import z from 'zod'
import { yearSchema } from '~~/shared/schemas/year'

const querySchema = z.object({
  idDepartement: departementIdSchema,
  currentYear: yearSchema
})

defineRouteMeta({
  openAPI: {
    tags: ['classes'],
    description: 'Obtenir, pour chaque formation du département, le nombre de stages et de soutenances de l’année universitaire courante.',
    parameters: [
      {
        name: 'idDepartement',
        in: 'query',
        description: 'Identifiant entier du département.',
        required: true,
        schema: { type: 'integer' }
      },
      {
        name: 'currentYear',
        in: 'query',
        description: 'Année universitaire courante (exemple : 2026-2027).',
        required: true,
        schema: { type: 'string' }
      }
    ],
    responses: {
      200: {
        description: 'Résumé des stages et soutenances, regroupé par formation.',
        content: {
          'application/json': {
            schema: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  name: { type: 'string' },
                  alternance: { type: 'boolean' },
                  stages: { type: 'integer' },
                  soutenances: { type: 'integer' }
                }
              }
            }
          }
        }
      },
      400: { description: 'Invalid query parameters.' }
    }
  }
})

export default defineEventHandler(async (event) => {
  const query = await getValidatedQuery(event, querySchema.parse)
  await checkAuthWithDepartmentsCheck(event, query.idDepartement, [UserRole.Secretary, UserRole.Teacher])

  const currentYear = query.currentYear

  const [formations, stages, soutenances] = await prisma.$transaction([
    prisma.formation.findMany({
      where: { idDepartement: query.idDepartement },
      select: {
        nomFormation: true,
        alternance: true,
        Inscription: {
          where: {
            annee: currentYear
          },
          select: {
            numEtu: true
          }
        }
      }
    }),
    prisma.stage.findMany({
      where: {
        Inscription: {
          is: {
            annee: currentYear,
            Formation: {
              is: { idDepartement: query.idDepartement }
            }
          }
        }
      },
      select: {
        idStage: true,
        Inscription: {
          select: {
            numEtu: true
          }
        }
      }
    }),
    prisma.soutenance.findMany({
      where: {
        annee: currentYear,
        SoutenanceStage: {
          some: {
            Stage: {
              is: {
                Inscription: {
                  is: {
                    annee: currentYear,
                    Formation: {
                      is: {
                        idDepartement: query.idDepartement
                      }
                    }
                  }
                }
              }
            }
          }
        }
      },
      select: {
        idSoutenance: true,
        SoutenanceStage: {
          select: {
            idStage: true
          }
        }
      }
    })
  ])

  return formations.map(({ nomFormation, alternance, Inscription }) => {
    const studentNumbers = new Set(
      Inscription.map(({ numEtu }) => numEtu)
    )
    const formationStageIds = new Set(
      stages
        .filter(({ Inscription }) => studentNumbers.has(Inscription.numEtu))
        .map(({ idStage }) => idStage)
    )
    const formationSoutenanceIds = new Set(
      soutenances
        .filter(({ SoutenanceStage }) =>
          SoutenanceStage.some(({ idStage }) =>
            formationStageIds.has(idStage)
          )
        )
        .map(({ idSoutenance }) => idSoutenance)
    )

    return {
      name: nomFormation,
      alternance,
      stages: formationStageIds.size,
      soutenances: formationSoutenanceIds.size
    }
  })
})
