import { prisma } from '~~/server/utils/prisma'
import { z } from 'zod'
import UserRole from '~~/shared/types/role'
import { checkAuthWithDepartmentsCheck } from '~~/server/utils/middleware'
import { yearSchema } from '~~/shared/schemas/year'

const paramsSchema = z.object({
  id: z.coerce.number().int().positive()
})

const querySchema = z.object({
  idDept: z.coerce.number().int().positive(),
  year: yearSchema
})

defineRouteMeta({
  openAPI: {
    tags: ['companies'],
    description: 'Retourner la liste des étudiants ayant réalisé une recherche de stage pour une entreprise donnée dans un département donné et pour une année donnée.',
    parameters: [
      {
        name: 'id',
        in: 'path',
        description: 'L\'identifiant de l\'entreprise à rechercher.',
        required: true,
        schema: { type: 'number' }
      },
      {
        name: 'idDept',
        in: 'query',
        description: 'L\'identifiant du département.',
        required: true,
        schema: { type: 'number' }
      },
      {
        name: 'year',
        in: 'query',
        description: 'L\'année pour laquelle rechercher les entreprises.',
        required: true,
        schema: { type: 'string' }
      }
    ],
    responses: {
      200: {
        description: 'La liste des entreprises correspondant à la recherche.',
        content: {
          'application/json': {
            schema: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  idEntreprise: { type: 'number' },
                  nom: { type: 'string' },
                  ville: { type: 'string' },
                  codePostal: { type: 'string' }
                }
              }
            }
          }
        }
      },
      403: { description: 'Forbidden' }
    }
  }
})

export default defineEventHandler(async (event) => {
  const query = await getValidatedQuery(event, querySchema.parse)
  await checkAuthWithDepartmentsCheck(event, query.idDept, [UserRole.Secretary, UserRole.Teacher])

  const params = await getValidatedRouterParams(event, paramsSchema.parse)

  return prisma.rechercheStage.findMany({
    where: {
      idEntreprise: params.id,
      Inscription: { annee: query.year, Formation: { idDepartement: query.idDept } }
    },
    select: {
      idRecherche: true,
      dateCreation: true,
      titre: true,
      status: true,
      Inscription: {
        select: {
          Formation: {
            select: {
              nomFormation: true
            }
          },
          Etudiant: {
            select: {
              nom: true,
              prenom: true
            }
          }
        }
      }
    }
  })
})
