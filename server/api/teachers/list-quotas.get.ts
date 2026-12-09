import { z } from 'zod'
import { prisma } from '~~/server/utils/prisma'
import { checkAuth } from '~~/server/utils/middleware'
import { yearSchema } from '~~/shared/schemas/year'
import UserRole from '~~/shared/types/role'

const querySchema = z.object({
  idDepartement: z.coerce.number().int().positive(),
  year: yearSchema
})

export default defineEventHandler(async (event) => {
  await checkAuth(event, [UserRole.Secretary, UserRole.Teacher])

  const query = await getValidatedQuery(event, querySchema.parse)

  const idDepartement = Number(query.idDepartement)
  const annee = query.year

  const teachersWithQuotas = await prisma.enseignant.findMany({
    where: {
      AnneeEnseignant: {
        some: {
          idDepartement,
          annee
        }
      }
    },
    select: {
      nom: true,
      prenom: true,
      AnneeEnseignant: {
        where: {
          idDepartement,
          annee
        },
        select: {
          QuotaEnseignant: {
            select: {
              idFormation: true,
              quotaTuteurs: true,
              Formation: {
                select: {
                  nomFormation: true,
                  alternance: true
                }
              }
            }
          }
        }
      },
      Stage: {
        where: {
          Inscription: {
            is: { annee }
          }
        },
        select: {
          idStage: true,
          Inscription: {
            select: {
              idFormation: true
            }
          }
        }
      }
    }
  })

  return teachersWithQuotas.map(
    ({ nom, prenom, AnneeEnseignant, Stage }) => ({
      Nom: [nom?.toUpperCase(), prenom].filter(Boolean).join(' '),
      ...Object.fromEntries(
        AnneeEnseignant.flatMap(({ QuotaEnseignant }) =>
          QuotaEnseignant.map(
            ({ idFormation, Formation, quotaTuteurs }) => {
              const stageCount = Stage.filter(({ Inscription }) =>
                Inscription.idFormation === idFormation
              ).length

              return [
                `${Formation.alternance ? 'Alternance' : 'Stage'} ${Formation.nomFormation}`,
                `${stageCount}/${quotaTuteurs}`
              ]
            }
          )
        )
      )
    })
  )
})
