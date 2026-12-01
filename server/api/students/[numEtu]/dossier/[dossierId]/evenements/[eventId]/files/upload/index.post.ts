import { z } from 'zod/v4'
import { dossierIdSchema, eventIdSchema } from '~~/shared/schemas/dossier'
import { studentIdSchema } from '~~/shared/schemas/student'
import { prisma } from '~~/server/utils/prisma'
import { checkAuthWithOnlySelfStudentData } from '~~/server/utils/middleware'
import AllowedMIMEFile from '~~/shared/const/AllowedMIMEFile'
import UserRole from '~~/shared/types/role'

import { randomUUID } from 'node:crypto'
import { writeFile } from 'node:fs/promises'
import { extname, join } from 'node:path'
import { fileTypeFromBuffer } from 'file-type'

defineRouteMeta({
  openAPI: {
    tags: ['students'],
    description: 'Supprimer un fichier joint à un événement.',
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
    requestBody: {
      required: true,
      content: {
        'multipart/form-data': {
          schema: {
            type: 'object',
            properties: {
              files: {
                type: 'array',
                items: {
                  type: 'string',
                  format: 'binary'
                }
              }
            },
            required: ['files']
          }
        }
      }
    },
    responses: {
      200: {
        description: 'File uploaded successfully.'
      },
      400: {
        description: 'Invalid file.'
      },
      403: {
        description: 'Forbidden.'
      }
    }
  }
})

const routeSchema = z.object({
  numEtu: studentIdSchema,
  dossierId: dossierIdSchema,
  eventId: eventIdSchema
})

export default defineEventHandler(async (event): Promise<APIResponse<EventFile[]>> => {
  const { numEtu, dossierId, eventId } = await getValidatedRouterParams(event, routeSchema.parse)

  await checkAuthWithOnlySelfStudentData(event, numEtu, [UserRole.Student])

  const { uploadDir } = useRuntimeConfig(event)
  const parts = await readMultipartFormData(event)
  if (!parts?.length) throw createError({ statusCode: 400, statusMessage: 'No file' })

  // await mkdir(uploadDir, { recursive: true })
  const saved: EventFile[] = []

  for (const part of parts) {
    if (part.name !== 'files' || !part.filename) continue

    if (part.data.byteLength > 10 * 1024 * 1024) {
      throw createError({ statusCode: 400, statusMessage: `File too large: ${part.filename} is ${part.data.byteLength} bytes > 10MB` })
    }

    const detectedMIME = await fileTypeFromBuffer(part.data)
    if (!detectedMIME || !AllowedMIMEFile.has(detectedMIME.mime)) {
      throw createError({ statusCode: 400, statusMessage: `Invalid file type: ${part.filename} is ${part.type} not allowed` })
    }

    const id = `${randomUUID()}${extname(part.filename).toLowerCase()}`

    await writeFile(join(uploadDir, id), part.data)
    saved.push({
      id,
      name: part.filename,
      size: part.data.byteLength,
      type: part.type
    })
  }

  // Save the uploaded files information in the database
  await prisma.$transaction(async (tx) => {
    for (const file of saved) {
      const pieceJointe = await tx.pieceJointe.create({
        data: {
          chemin: join(uploadDir, file.id),
          nom: file.name,
          taille: file.size,
          type: file.type
        }
      })

      file.id = pieceJointe.idPieceJointe.toString()

      await tx.lienPj.create({
        data: {
          idDemarche: eventId,
          idRecherche: dossierId,
          idPieceJointe: pieceJointe.idPieceJointe
        }
      })
    }
  })

  return { statusCode: 200, data: saved }
})
