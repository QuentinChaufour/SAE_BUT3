import { z } from 'zod'
import { prisma } from '~~/server/utils/prisma'
import { yearSchema } from '~~/shared/schemas/year'

const querySchema = z.object({
  departmentId: z.coerce.number().int().positive(),
  formation: z.string().trim().min(1),
  year: yearSchema
})

export default defineEventHandler(async (event) => {
  // TODO (deploy): Décomenter le checkAuth
  // await checkAuth(event, [UserRole.Secretary, UserRole.Teacher])

  const { departmentId, formation, year } = await getValidatedQuery(event, querySchema.parse)
  const inscriptions = await prisma.inscription.findMany({
    where: {
      annee: year,
      Formation: {
        nomFormation: formation,
        idDepartement: departmentId
      }
    },
    select: {
      Etudiant: {
        select: {
          numEtu: true,
          nom: true,
          prenom: true
        }
      },
      Stage: {
        select: {
          dateFin: true
        }
      }
    },
    orderBy: [
      { Etudiant: { nom: 'asc' } },
      { Etudiant: { prenom: 'asc' } }
    ]
  })

  return inscriptions.map(({ Etudiant, Stage }) => {
    const dateFinStage = Stage.reduce<Date | null>((latestDate, stage) => {
      if (!stage.dateFin || (latestDate && stage.dateFin <= latestDate)) {
        return latestDate
      }

      return stage.dateFin
    }, null)

    return {
      ...Etudiant,
      dateFinStage: dateFinStage?.toISOString().slice(0, 10) ?? null
    }
  })
})
