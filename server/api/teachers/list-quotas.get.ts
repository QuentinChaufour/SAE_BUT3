import { z } from 'zod'
import { prisma } from '~~/server/utils/prisma'
import { checkAuthWithDepartmentsCheck } from '~~/server/utils/middleware'
import { yearSchema } from '~~/shared/schemas/year'
import UserRole from '~~/shared/types/role'

const querySchema = z.object({
  idDepartement: z.coerce.number().int().positive(),
  year: yearSchema
})

defineRouteMeta({
  openAPI: {
    tags: ['teachers'],
    description: 'Lister les quotas de tutorat des enseignants d’un département pour une année universitaire.',
    parameters: [
      {
        name: 'idDepartement',
        in: 'query',
        description: 'Identifiant du département.',
        required: true,
        schema: { type: 'integer', minimum: 1 }
      },
      {
        name: 'year',
        in: 'query',
        description: 'Année universitaire au format YYYY-YYYY, avec deux années consécutives.',
        required: true,
        schema: { type: 'string', example: '2026-2027' }
      }
    ],
    responses: {
      200: {
        description: 'Les quotas et le nombre de stages attribués, regroupés par enseignant.',
        content: {
          'application/json': {
            schema: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  Nom: { type: 'string' }
                },
                additionalProperties: { type: 'string' }
              }
            }
          }
        }
      },
      400: { description: 'Identifiant du département ou année universitaire invalide.' },
      403: { description: 'Forbidden' }
    }
  }
})

export default defineEventHandler(async (event) => {
  const query = await getValidatedQuery(event, querySchema.parse)
  await checkAuthWithDepartmentsCheck(event, query.idDepartement, [UserRole.Secretary, UserRole.Teacher])

  const idDepartement = Number(query.idDepartement)
  const annee = query.year

  const teachersWithQuotas = await prisma.enseignant.findMany({
    where: {
      AnneeEnseignant: {
        some: {
          idDepartement,
          annee
        }
      }
    },
    select: {
      nom: true,
      prenom: true,
      AnneeEnseignant: {
        where: {
          idDepartement,
          annee
        },
        select: {
          QuotaEnseignant: {
            select: {
              idFormation: true,
              quotaTuteurs: true,
              Formation: {
                select: {
                  nomFormation: true,
                  alternance: true
                }
              }
            }
          }
        }
      },
      Stage: {
        where: {
          Inscription: {
            is: { annee }
          }
        },
        select: {
          idStage: true,
          Inscription: {
            select: {
              idFormation: true
            }
          }
        }
      }
    }
  })

  return teachersWithQuotas.map(
    ({ nom, prenom, AnneeEnseignant, Stage }) => ({
      Nom: [nom?.toUpperCase(), prenom].filter(Boolean).join(' '),
      ...Object.fromEntries(
        AnneeEnseignant.flatMap(({ QuotaEnseignant }) =>
          QuotaEnseignant.map(
            ({ idFormation, Formation, quotaTuteurs }) => {
              const stageCount = Stage.filter(({ Inscription }) =>
                Inscription.idFormation === idFormation
              ).length

              return [
                `${Formation.alternance ? 'Alternance' : 'Stage'} ${Formation.nomFormation}`,
                `${stageCount}/${quotaTuteurs}`
              ]
            }
          )
        )
      )
    })
  )
})
