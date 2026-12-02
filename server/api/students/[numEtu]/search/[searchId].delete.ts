import { prisma } from '~~/server/utils/prisma'
import { z } from 'zod/v4'
import UserRole from '~~/shared/types/role'
import { studentIdSchema } from '~~/shared/schemas/student'
import { checkAuthWithOnlySelfStudentData } from '~~/server/utils/middleware'
import { unlink } from 'fs/promises'

const paramsSchema = z.object({
  numEtu: studentIdSchema,
  searchId: z.coerce.number().int().positive('L\'identifiant de la recherche doit être un entier positif.')
})

defineRouteMeta({
  openAPI: {
    tags: ['students'],
    description: 'Supprimer une recherche d\'un étudiant.',
    responses: {
      204: { description: 'Le dossier de recherche a été supprimé avec succès.' },
      400: { description: 'Les paramètres ou les données fournies sont invalides.' },
      404: { description: 'La recherche demandée n\'a pas été trouvée.' },
      403: { description: 'Forbidden' }
    }
  }
})

export default defineEventHandler(async (event) => {
  const params = await getValidatedRouterParams(event, paramsSchema.parse)

  await checkAuthWithOnlySelfStudentData(event, params.numEtu, [UserRole.Student])

  const exist = await prisma.rechercheStage.findUnique({
    where: {
      idRecherche: params.searchId,
      Inscription: { numEtu: params.numEtu }
    },
    select: {
      idRecherche: true,
      DemarcheContact: true,
      LienPj: {
        select: {
          PieceJointe: {
            select: {
              idPieceJointe: true,
              chemin: true
            }
          }
        }
      }
    }
  })
  if (!exist) throw createError({ statusCode: 404, message: 'Search not found' })

  await Promise.all(exist.LienPj.map(async (lien) => {
    const pieceJointe = lien.PieceJointe
    // Supprimer le fichier du système de fichiers
    try {
      await unlink(pieceJointe.chemin)
    } catch (err) {
      console.error(`Erreur lors de la suppression du fichier ${pieceJointe.chemin}:`, err)
    }
  }))

  const searchId = params.searchId
  await prisma.$transaction(async (tx) => {
    await tx.lienPj.deleteMany({ where: { idRecherche: searchId } })
    await Promise.all(exist.LienPj.map(async (lien) => {
      const pieceJointe = lien.PieceJointe
      await tx.pieceJointe.delete({ where: { idPieceJointe: pieceJointe.idPieceJointe } })
    }))

    await tx.demarcheContact.deleteMany({ where: { idRecherche: searchId } })
    await tx.demarcheRechercheContact.deleteMany({ where: { DemarcheEvenement: { idRecherche: searchId } } })
    await tx.departementTagRecherche.deleteMany({ where: { idRecherche: searchId } })
    await tx.demarcheEvenement.deleteMany({ where: { idRecherche: searchId } })
    await tx.rechercheStage.delete({ where: { idRecherche: searchId } })
  })

  return sendNoContent(event)
})
