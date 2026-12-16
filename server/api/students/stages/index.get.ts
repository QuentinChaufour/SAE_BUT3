import { z } from 'zod'
import { prisma } from '~~/server/utils/prisma'
import { checkAuth } from '~~/server/utils/middleware'
import { departementIdSchema } from '~~/shared/schemas/departement'
import { yearSchema } from '~~/shared/schemas/year'
import UserRole from '~~/shared/types/role'

const querySchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  year: yearSchema,
  idDepartement: departementIdSchema
})

export default defineEventHandler(async (event) => {
  await checkAuth(event, [UserRole.Secretary, UserRole.Teacher])

  const query = await getValidatedQuery(event, querySchema.parse)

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
