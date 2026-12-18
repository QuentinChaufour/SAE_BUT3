import z from 'zod'
import { prisma } from '~~/server/utils/prisma'
import { departementIdSchema } from '~~/shared/schemas/departement'
import { studentIdSchema } from '~~/shared/schemas/student'
import { yearSchema } from '~~/shared/schemas/year'
import UserRole from '~~/shared/types/role'
import { checkAuthWithDepartmentsCheck } from '~~/server/utils/middleware'

const paramsSchema = z.object({
  numEtu: studentIdSchema
})

const querySchema = z.object({
  idDepartement: departementIdSchema,
  currentYear: yearSchema
})

defineRouteMeta({
  openAPI: {
    tags: ['students'],
    description: 'Récupérer les stages associés à un étudiant pour un département et une année universitaire.',
    parameters: [
      {
        name: 'numEtu',
        in: 'path',
        description: 'Numéro de l’étudiant',
        required: true,
        schema: { type: 'string' }
      },
      {
        name: 'idDepartement',
        in: 'query',
        description: 'Identifiant du département.',
        required: true,
        schema: { type: 'integer', minimum: 0 }
      },
      {
        name: 'currentYear',
        in: 'query',
        description: 'Année universitaire au format YYYY-YYYY, avec deux années consécutives.',
        required: true,
        schema: { type: 'string', example: '2026-2027' }
      }
    ],
    responses: {
      200: {
        description: 'Les stages de l’étudiant, accompagnés des informations de l’inscription et de l’étudiant.',
        content: {
          'application/json': {
            schema: {
              type: 'object',
              properties: {
                leStage: {
                  type: 'array',
                  items: {
                    type: 'object',
                    description: 'Stage avec son tuteur d’entreprise, son enseignant, l’année universitaire et l’étudiant.',
                    properties: {
                      idStage: { type: 'integer' },
                      dateDebut: { type: 'string', format: 'date', nullable: true },
                      dateFin: { type: 'string', format: 'date', nullable: true },
                      titre: { type: 'string', nullable: true },
                      description: { type: 'string', nullable: true },
                      type: { type: 'string', enum: ['Alternance', 'Stage'] },
                      confidentielle: { type: 'boolean' },
                      annee: { type: 'string' },
                      numEtu: { type: 'string' },
                      TuteurEntreprise: { type: 'object', description: 'Tuteur incluant son entreprise.' },
                      Enseignant: { type: 'object', nullable: true },
                      AnneeUniversitaire: { type: 'object' },
                      Etudiant: { type: 'object' }
                    }
                  }
                }
              }
            }
          }
        }
      },
      400: { description: 'Invalid student number, university year or department ID.' },
      403: { description: 'Forbidden' },
      404: { description: 'No stage found for this student and these criteria.' }
    }
  }
})

export default defineEventHandler(async (event) => {
  const query = await getValidatedQuery(event, querySchema.parse)
  await checkAuthWithDepartmentsCheck(event, query.idDepartement, [UserRole.Secretary, UserRole.Teacher])

  const params = await getValidatedRouterParams(event, paramsSchema.parse)

  const stages = await prisma.stage.findMany({
    where: {
      Inscription: {
        numEtu: params.numEtu,
        annee: query.currentYear,
        Formation: {
          idDepartement: query.idDepartement
        }
      }
    },

    include: {
      TuteurEntreprise: {
        include: {
          Entreprise: true
        }
      },
      Enseignant: true,
      Inscription: {
        include: {
          AnneeUniversitaire: true,
          Etudiant: true
        }
      }
    }
  })

  if (stages.length === 0) {
    throw createError({
      statusCode: 404,
      statusMessage: 'Stage not found'
    })
  }

  return {
    leStage: stages.map(({ Inscription, ...stage }) => ({
      ...stage,
      annee: Inscription.annee,
      numEtu: Inscription.numEtu,
      type: stage.type ? 'Alternance' : 'Stage',
      AnneeUniversitaire: Inscription.AnneeUniversitaire,
      Etudiant: Inscription.Etudiant
    }))
  }
})
