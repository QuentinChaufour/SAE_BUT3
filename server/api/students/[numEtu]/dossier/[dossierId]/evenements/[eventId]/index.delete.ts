import { z } from 'zod/v4'
import { dossierIdSchema, eventIdSchema } from '~~/shared/schemas/dossier'
import { studentIdSchema } from '~~/shared/schemas/student'
import { prisma } from '~~/server/utils/prisma'
import { checkAuthWithOnlySelfStudentData } from '~~/server/utils/middleware'
import UserRole from '~~/shared/types/role'
import { unlink } from 'node:fs/promises'

defineRouteMeta({
  openAPI: {
    tags: ['students'],
    description: 'Supprimer un événement.',
    parameters: [
      {
        name: 'numEtu',
        in: 'path',
        required: true,
        description: 'Numéro de l\'étudiant.',
        schema: {
          type: 'string'
        }
      },
      {
        name: 'dossierId',
        in: 'path',
        required: true,
        description: 'ID du dossier.',
        schema: {
          type: 'number'
        }
      },
      {
        name: 'eventId',
        in: 'path',
        required: true,
        description: 'ID de l\'événement.',
        schema: {
          type: 'number'
        }
      }
    ],
    responses: {
      204: {
        description: 'Event deleted successfully.'
      },
      403: {
        description: 'Forbidden.'
      },
      404: {
        description: 'Event not found.'
      }
    }
  }
})

const routeSchema = z.object({
  numEtu: studentIdSchema,
  dossierId: dossierIdSchema,
  eventId: eventIdSchema
})

export default defineEventHandler(async (event) => {
  const { numEtu, dossierId, eventId } = (await getValidatedRouterParams(event, routeSchema.parse))

  await checkAuthWithOnlySelfStudentData(event, numEtu, [UserRole.Student])

  // TODO transaction & files

  const existingEvent = await prisma.demarcheEvenement.findUnique({
    where: {
      idRecherche: dossierId,
      idDemarche: eventId
    },
    select: {
      idDemarche: true,
      idRecherche: true,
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

  if (!existingEvent) {
    return sendError(event, createError({
      statusCode: 404,
      message: 'event not found'
    }))
  }

  // Delete all associated files
  await Promise.all(existingEvent.LienPj.map(async (lien) => {
    const filePath = lien.PieceJointe.chemin
    try {
      await unlink(filePath)
    } catch (err) {
      console.error(`Failed to delete file at ${filePath}:`, err)
    }
  }))

  await prisma.$transaction(async (prisma) => {
    await prisma.demarcheRechercheContact.deleteMany({
      where: {
        idDemarche: eventId
      }
    })

    await prisma.lienPj.deleteMany({
      where: {
        idDemarche: eventId
      }
    })

    await Promise.all(existingEvent.LienPj.map(async (lien) => {
      await prisma.pieceJointe.delete({
        where: {
          idPieceJointe: lien.PieceJointe.idPieceJointe
        }
      })
    }))

    await prisma.demarcheEvenement.delete({
      where: {
        idRecherche: dossierId,
        idDemarche: eventId
      }
    })
  })

  return {
    statusCode: 204
  }
})
