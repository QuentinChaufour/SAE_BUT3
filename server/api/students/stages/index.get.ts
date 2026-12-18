import { prisma } from '~~/server/utils/prisma'
import UserRole from '~~/shared/types/role'
import { checkAuthWithDepartmentsCheck } from '~~/server/utils/middleware'
import { z } from 'zod/v4'
import type { EtudiantWhereInput } from '~~/generated/prisma/models'
import { idDepartementSchema } from '~~/shared/schemas/department'

const querySchema = z.object({
  department_id: idDepartementSchema,
  search: z.string().max(100, { message: 'La recherche ne peut pas dépasser 100 caractères.' }).optional()
})

defineRouteMeta({
  openAPI: {
    tags: ['students'],
    description: 'Obtenir la liste des étudiants.',
    parameters: [
      {
        name: 'department_id',
        in: 'query',
        description: 'Filtrer les étudiants rattachés à un département spécifique.',
        required: true,
        schema: { type: 'number' }
      },
      {
        name: 'search',
        in: 'query',
        description: 'Filtrer les étudiants par nom, prénom ou numéro étudiant.',
        required: false,
        schema: { type: 'string' }
      }
    ],
    responses: {
      200: {
        description: 'La liste des étudiants.',
        content: {
          'application/json': {
            schema: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  numEtu: { type: 'string' },
                  nom: { type: 'string' },
                  prenom: { type: 'string' },
                  email: { type: 'string' }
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
  await checkAuthWithDepartmentsCheck(event, query.department_id, [UserRole.Secretary])

  const where: EtudiantWhereInput = {
    Inscription: {
      some: {
        Formation: { idDepartement: query.department_id }
      }
    }
  }
  if (query.search) {
    where['OR'] = [
      { nom: { contains: query.search, mode: 'insensitive' } },
      { prenom: { contains: query.search, mode: 'insensitive' } },
      { numEtu: { contains: query.search, mode: 'insensitive' } }
    ]
  }

  const students = await prisma.etudiant.findMany({
    where,
    select: {
      numEtu: true,
      nom: true,
      prenom: true,
      email: true
    },
    take: 10,
    orderBy: { numEtu: 'asc' }
  })
  return students
})
