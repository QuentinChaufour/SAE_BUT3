import { z } from 'zod/v4'
import { checkAuth } from '~~/server/utils/middleware'
import UserRole from '~~/shared/types/role'
import { prisma } from '~~/server/utils/prisma'
import { getMostRelevantStatus } from '~~/shared/const/statusOrder'

import { departementIdSchema } from '~~/shared/schemas/departement'
import { yearSchema } from '~~/shared/schemas/year'

defineRouteMeta({
  openAPI: {
    tags: ['students'],
    description: 'Récupère un résumé des recherches des étudiants pour un département et une année donnée.',
    parameters: [
      {
        name: 'departementId',
        in: 'query',
        required: true,
        description: 'ID du département',
        schema: { type: 'number' }
      },
      {
        name: 'year',
        in: 'query',
        required: true,
        description: 'Année de l\'inscription au format YYYY-YYYY',
        schema: { type: 'string' }
      }
    ],
    responses: {
      200: {
        description: 'Résumé des recherches des étudiants pour le département et l\'année donnés.',
        content: {
          'application/json': {
            schema: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  numEtu: { type: 'string', description: 'Numéro étudiant' },
                  nom: { type: 'string', description: 'Nom de l\'étudiant' },
                  prenom: { type: 'string', description: 'Prénom de l\'étudiant' },
                  promotion: { type: 'string', description: 'Nom de la formation' },
                  statusRecherche: { type: 'string', description: 'Statut de la recherche de stage' },
                  nbCandidatures: { type: 'number', description: 'Nombre de candidatures' }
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

const querySchema = z.object({
  departementId: departementIdSchema,
  year: yearSchema
})

export default defineEventHandler(async (event) => {
  await checkAuth(event, [UserRole.Teacher, UserRole.Secretary])

  const query = await getValidatedQuery(event, querySchema.parse)

  const studentsFullData = await prisma.etudiant.findMany({
    where: {
      Inscription: {
        some: {
          annee: query.year,
          Formation: {
            is: {
              idDepartement: query.departementId
            }
          }
        }
      }
    },
    select: {
      numEtu: true,
      nom: true,
      prenom: true,
      Inscription: {
        select: {
          idInscription: true,
          annee: true,
          Formation: {
            select: {
              nomFormation: true
            }
          },
          RechercheStage: {
            include: {
              DemarcheEvenement: true
            }
          }
        }
      }
    }
  })

  const students: StudentInfo[] = []

  for (const student of studentsFullData) {
    const currentInscription = student.Inscription.find(inscription => inscription.annee === query.year)

    const nbCandidatures = currentInscription?.RechercheStage.length || 0
    const statusRecherche = getMostRelevantStatus(currentInscription?.RechercheStage.map(recherche => recherche.status) ?? [])

    students.push({
      numEtu: student.numEtu,
      nom: student.nom,
      prenom: student.prenom,
      promotion: currentInscription?.Formation.nomFormation,
      statusRecherche: statusRecherche || undefined,
      nbCandidatures: nbCandidatures
    })
  }

  return students
})
