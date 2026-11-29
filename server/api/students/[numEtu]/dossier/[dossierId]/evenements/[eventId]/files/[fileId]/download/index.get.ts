import { z } from 'zod/v4'
import { createReadStream } from 'node:fs'
import { stat } from 'node:fs/promises'
import { basename } from 'node:path'
import { prisma } from '~~/server/utils/prisma'
import { dossierIdSchema, eventIdSchema } from '~~/shared/schemas/dossier'
import { studentIdSchema } from '~~/shared/schemas/student'
import { checkAuthWithOnlySelfStudentData } from '~~/server/utils/middleware'
import UserRole from '~~/shared/types/role'

defineRouteMeta({
  openAPI: {
    tags: ['student'],
    description: 'Télécharger un fichier spécifique d\'un événement dans un dossier de recherche d\'un étudiant.',
    parameters: [
      {
        name: 'numEtu',
        in: 'path',
        description: 'Le numéro d\'étudiant.',
        required: true,
        schema: { type: 'string' }
      },
      {
        name: 'dossierId',
        in: 'path',
        description: 'Filtrer un dossier de recherche spécifique de l\'étudiant.',
        required: true,
        schema: { type: 'number' }
      },
      {
        name: 'eventId',
        in: 'path',
        description: 'Filtrer un événement spécifique de l\'étudiant.',
        required: true,
        schema: { type: 'number' }
      },
      {
        name: 'fileId',
        in: 'path',
        description: 'Filtrer un fichier spécifique de l\'étudiant.',
        required: true,
        schema: { type: 'number' }
      }
    ],
    responses: {
      200: {
        description: 'Le fichier demandé.',
        content: {
          'application/octet-stream': {
          }
        }

      },
      403: { description: 'Forbidden' },
      404: { description: 'File not found' }
    }
  }
})

const routeSchema = z.object({
  numEtu: studentIdSchema,
  dossierId: dossierIdSchema,
  eventId: eventIdSchema,
  fileId: z.string().trim().regex(/^\d+$/, 'L\'identifiant du fichier doit être un nombre').transform(Number)
})

export default defineEventHandler(async (event) => {
  const { numEtu, dossierId, eventId, fileId } = await getValidatedRouterParams(event, routeSchema.parse)

  await checkAuthWithOnlySelfStudentData(event, numEtu, [UserRole.Student, UserRole.Admin, UserRole.Secretary])

  const eventFile = await prisma.lienPj.findFirst({
    where: {
      idDemarche: eventId,
      idRecherche: dossierId,
      idPieceJointe: fileId
    },
    select: {
      PieceJointe: {
        select: {
          nom: true,
          chemin: true,
          type: true,
          taille: true
        }
      }
    }
  }).then(async (lienPj) => {
    return {
      nom: lienPj?.PieceJointe.nom,
      chemin: lienPj?.PieceJointe.chemin,
      type: lienPj?.PieceJointe.type,
      taille: lienPj?.PieceJointe.taille
    }
  })
  if (!eventFile?.chemin || !eventFile?.nom) {
    throw createError({
      statusCode: 404,
      statusMessage: 'File not found'
    })
  }
  const fileStat = await stat(eventFile.chemin).catch(() => null)

  if (!fileStat || !fileStat.isFile()) {
    throw createError({
      statusCode: 404,
      statusMessage: 'File not found'
    })
  }

  const fileName = basename(eventFile.nom!)

  setResponseHeader(event, 'Content-Disposition', `attachment; filename="${fileName}"`)
  setResponseHeader(event, 'Content-Type', eventFile.type || 'application/octet-stream')
  setResponseHeader(event, 'X-Content-Type-Options', 'nosniff')
  setResponseHeader(event, 'Content-Length', eventFile.taille || fileStat.size)

  return await sendStream(event, createReadStream(eventFile.chemin))
})
