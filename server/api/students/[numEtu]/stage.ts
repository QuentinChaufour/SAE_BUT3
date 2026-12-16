import z from 'zod'
import { prisma } from '~~/server/utils/prisma'
import { departementIdSchema } from '~~/shared/schemas/departement'
import { studentIdSchema } from '~~/shared/schemas/student'
import { yearSchema } from '~~/shared/schemas/year'
import UserRole from '~~/shared/types/role'

const paramsSchema = z.object({
  numEtu: studentIdSchema
})

const querySchema = z.object({
  idDepartement: departementIdSchema,
  currentYear: yearSchema
})

export default defineEventHandler(async (event) => {
  await checkAuth(event, [UserRole.Secretary, UserRole.Teacher])

  const params = await getValidatedRouterParams(event, paramsSchema.parse)
  const query = await getValidatedQuery(event, querySchema.parse)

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
