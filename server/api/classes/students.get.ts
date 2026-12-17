import { z } from 'zod'
import { prisma } from '~~/server/utils/prisma'
import { checkAuth } from '~~/server/utils/middleware'
import { yearSchema } from '~~/shared/schemas/year'
import UserRole from '~~/shared/types/role'

const querySchema = z.object({
  departmentId: z.coerce.number().int().positive(),
  formation: z.string().trim().min(1),
  year: yearSchema
})

export default defineEventHandler(async (event) => {
  await checkAuth(event, [UserRole.Secretary, UserRole.Teacher])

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
          dateFin: true,
          Enseignant: {
            select: {
              nom: true,
              prenom: true
            }
          }
        }
      }
    },
    orderBy: [
      { Etudiant: { nom: 'asc' } },
      { Etudiant: { prenom: 'asc' } }
    ]
  })

  return inscriptions.map(({ Etudiant, Stage }) => {
    const latestStage = Stage.reduce<(typeof Stage)[number] | null>((latest, stage) => {
      if (!stage.dateFin || (latest?.dateFin && stage.dateFin <= latest.dateFin)) {
        return latest
      }

      return stage
    }, null)
    const dateFinStage = latestStage?.dateFin ?? null
    const tuteur = latestStage?.Enseignant
      ?? Stage.find(stage => stage.Enseignant)?.Enseignant

    return {
      ...Etudiant,
      dateFinStage: dateFinStage?.toISOString().slice(0, 10) ?? null,
      tuteurStage: tuteur
        ? [tuteur.prenom, tuteur.nom].filter(Boolean).join(' ') || null
        : null
    }
  })
})
