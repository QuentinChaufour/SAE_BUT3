import { z } from 'zod'
import { prisma } from '~~/server/utils/prisma'
import { checkAuthWithDepartmentsCheck } from '~~/server/utils/middleware'
import { departementIdSchema } from '~~/shared/schemas/departement'
import { yearSchema } from '~~/shared/schemas/year'
import UserRole from '~~/shared/types/role'

const querySchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  year: yearSchema,
  idDepartement: departementIdSchema
})

defineRouteMeta({
  openAPI: {
    tags: ['students'],
    description: 'Lister les stages d’un département pour une année universitaire, avec pagination.',
    parameters: [
      {
        name: 'page',
        in: 'query',
        description: 'Numéro de page (20 stages par page). Par défaut : 1.',
        required: false,
        schema: { type: 'integer', minimum: 1, default: 1 }
      },
      {
        name: 'year',
        in: 'query',
        description: 'Année universitaire au format YYYY-YYYY, avec deux années consécutives.',
        required: true,
        schema: { type: 'string', example: '2026-2027' }
      },
      {
        name: 'idDepartement',
        in: 'query',
        description: 'Identifiant du département.',
        required: true,
        schema: { type: 'integer', minimum: 0 }
      }
    ],
    responses: {
      200: {
        description: 'La page de stages et le nombre total de stages correspondant aux filtres.',
        content: {
          'application/json': {
            schema: {
              type: 'object',
              properties: {
                listStage: {
                  type: 'array',
                  items: {
                    type: 'object',
                    description: 'Stage avec son tuteur d’entreprise, son enseignant et son inscription (incluant l’étudiant).',
                    properties: {
                      idStage: { type: 'integer' },
                      dateDebut: { type: 'string', format: 'date', nullable: true },
                      dateFin: { type: 'string', format: 'date', nullable: true },
                      titre: { type: 'string', nullable: true },
                      description: { type: 'string', nullable: true },
                      type: { type: 'boolean' },
                      confidentielle: { type: 'boolean' },
                      TuteurEntreprise: { type: 'object', description: 'Tuteur incluant son entreprise.' },
                      Enseignant: { type: 'object', nullable: true },
                      Inscription: { type: 'object', description: 'Inscription incluant les informations de l’étudiant.' }
                    }
                  }
                },
                total: { type: 'integer' }
              }
            }
          }
        }
      },
      400: { description: 'Numéro de page, année universitaire ou identifiant du département invalide.' },
      403: { description: 'Forbidden' }
    }
  }
})

export default defineEventHandler(async (event) => {
  const query = await getValidatedQuery(event, querySchema.parse)
  await checkAuthWithDepartmentsCheck(event, query.idDepartement, [UserRole.Secretary, UserRole.Teacher])

  const page = Number(query.page)
  const skpElem = (page - 1) * 20

  const where = {
    Inscription: {
      annee: query.year,
      Formation: {
        idDepartement: query.idDepartement
      }
    }
  }

  const stages = await prisma.stage.findMany({
    where,

    skip: skpElem,
    take: 20, // Take the next 20 elements

    include: {
      TuteurEntreprise: {
        include: {
          Entreprise: true
        }
      },
      Enseignant: true,
      Inscription: {
        include: {
          Etudiant: true
        }
      }
    }

  })

  const total = await prisma.stage.count({ where })
  return { listStage: stages, total }
})
