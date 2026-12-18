import { prisma } from '~~/server/utils/prisma'
import { checkAuthWithDepartmentsCheck } from '~~/server/utils/middleware'
import UserRole from '~~/shared/types/role'
import z from 'zod'
import { departementIdSchema } from '~~/shared/schemas/departement'
import { yearSchema } from '~~/shared/schemas/year'

const querySchema = z.object({
  idDepartement: departementIdSchema,
  currentYear: yearSchema
})

defineRouteMeta({
  openAPI: {
    tags: ['classes'],
    description: 'Obtenir, pour chaque formation du département, le nombre d’étudiants et de stages de l’année universitaire courante.',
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
        description: 'Résumé des effectifs et stages, regroupé par formation.',
        content: {
          'application/json': {
            schema: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  name: { type: 'string' },
                  etudiants: { type: 'integer' },
                  alternance: { type: 'boolean' },
                  stages: { type: 'integer' }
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

  const [formations, stages] = await prisma.$transaction([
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
              is: {
                idDepartement: query.idDepartement
              }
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
    })
  ])

  return formations.map(({ nomFormation, alternance, Inscription }) => {
    const formationStages = stages.filter(
      ({ Inscription: stageInscription }) =>
        Inscription.some(inscription => inscription.numEtu === stageInscription.numEtu)
    )
    const stageIds = new Set(
      formationStages.map(({ idStage }) => idStage)
    )

    return {
      name: nomFormation,
      etudiants: Inscription.length,
      alternance,
      stages: stageIds.size
    }
  })
})
