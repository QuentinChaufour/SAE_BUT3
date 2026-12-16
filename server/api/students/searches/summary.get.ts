import { z } from 'zod/v4'
import { checkAuth } from '~~/server/utils/middleware'
import UserRole from '~~/shared/types/role'
import { prisma } from '~~/server/utils/prisma'
import { getMostRelevantStatus } from '~~/shared/const/statusOrder'

import { departementIdSchema } from '~~/shared/schemas/departement'
import { yearSchema } from '~~/shared/schemas/year'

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
  
  if(!studentsFullData) {
    throw createError({
      statusCode: 404,
      statusMessage: 'No students found for the given department and year.'
    })
  }

  let students: StudentInfo[] = []

  for(const student of studentsFullData) {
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
