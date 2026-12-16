import { z } from 'zod/v4'
import { prisma } from '~~/server/utils/prisma'
import { dossierIdSchema } from '~~/shared/schemas/dossier'
import { studentIdSchema } from '~~/shared/schemas/student'
import { checkAuthWithOnlySelfStudentData } from '~~/server/utils/middleware'
import UserRole from '~~/shared/types/role'

defineRouteMeta({
  openAPI: {
    tags: ['student'],
    description: 'Obtenir un dossier de recherche d\'un étudiant.',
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
      }
    ],
    responses: {
      200: {
        description: 'Le dossier complet.',
        content: {
          'application/json': {
            schema: {
              type: 'object',
              properties: {
                statusCode: { type: 'number' },
                data: {
                  type: 'object',
                  properties: {
                    idRecherche: { type: 'number' },
                    description: { type: 'string' },
                    titre: { type: 'string' },
                    alternance: { type: 'boolean' },
                    status: { type: 'string' },
                    Entreprise: {
                      type: 'object',
                      properties: {
                        nom: { type: 'string' },
                        nomEtab: { type: 'string' },
                        adresse: { type: 'string' },
                        codePostal: { type: 'string' },
                        ville: { type: 'string' }
                      }
                    },
                    DemarcheEvenement: {
                      type: 'array',
                      items: {
                        type: 'object',
                        properties: {
                          idDemarche: { type: 'number' },
                          date: { type: 'string', format: 'date-time' },
                          description: { type: 'string' },
                          titre: { type: 'string' },
                          status: { type: 'string' },
                          source: { type: 'string' },
                          LienPj: {
                            type: 'array',
                            items: {
                              type: 'object',
                              properties: {
                                PieceJointe: {
                                  type: 'object',
                                  properties: {
                                    idPieceJointe: { type: 'number' },
                                    nom: { type: 'string' },
                                    taille: { type: 'number' },
                                    type: { type: 'string' }
                                  }
                                }
                              }
                            }
                          },
                          DemarcheRechercheContact: {
                            type: 'array',
                            items: {
                              type: 'object',
                              properties: {
                                DemarcheContact: { type: 'object' }
                              }
                            }
                          }
                        }
                      }
                    },
                    DepartementTagRecherche: {
                      type: 'array',
                      items: {
                        type: 'object',
                        properties: {
                          idTagRecherche: { type: 'number' },
                          DepartementTag: { type: 'object' }
                        }
                      }
                    }
                  }
                }
              }
            }
          }
        }
      },
      403: { description: 'Forbidden' },
      404: { description: 'Dossier not found' }
    }
  }
})

const paramsSchema = z.object({
  numEtu: studentIdSchema,
  dossierId: dossierIdSchema
})

export default defineEventHandler(async (event) => {
  const { numEtu, dossierId } = await getValidatedRouterParams(event, paramsSchema.parse)

  await checkAuthWithOnlySelfStudentData(event, numEtu, [UserRole.Student, UserRole.Secretary, UserRole.Teacher, UserRole.Admin])

  const dossier = await prisma.rechercheStage.findUnique({
    select: {
      idRecherche: true,
      description: true,
      titre: true,
      alternance: true,
      status: true,
      Entreprise: {
        select: {
          nom: true,
          nomEtab: true,
          adresse: true,
          codePostal: true,
          ville: true
        }
      },
      DemarcheEvenement: {
        select: {
          idDemarche: true,
          date: true,
          description: true,
          titre: true,
          status: true,
          source: true,
          LienPj: {
            select: {
              PieceJointe: {
                select: {
                  idPieceJointe: true,
                  nom: true,
                  taille: true,
                  type: true
                }
              }
            }
          },
          DemarcheRechercheContact: {
            select: {
              DemarcheContact: true
            }
          }
        },
        orderBy: {
          date: 'desc'
        }
      },
      DepartementTagRecherche: {
        select: {
          DepartementTag: true
        }
      }
    },
    where: {
      idRecherche: dossierId,
      Inscription: {
        numEtu: numEtu
      }
    }
  })

  if (!dossier) {
    return sendError(event, createError({
      statusCode: 404,
      message: 'Dossier not found'
    }))
  }

  return {
    statusCode: 200,
    data: dossier
  }
})
