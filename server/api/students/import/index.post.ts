import { prisma } from '~~/server/utils/prisma'
import UserRole from '~~/shared/types/role'
import { checkAuthWithDepartmentsCheck } from '~~/server/utils/middleware'
import z from 'zod'
import { studentSchema } from '~~/shared/schemas/student'

const schema = z.object({
  idDepartment: z.number().int().positive(),
  students: z.record(z.string().max(255), z.array(studentSchema))
})

defineRouteMeta({
  openAPI: {
    tags: ['students'],
    description: 'Importer un ensemble d\'étudiants, avec création automatique des formations si elles n\'existent pas.',
    requestBody: {
      required: true,
      content: {
        'application/json': {
          schema: {
            type: 'object',
            required: ['idDepartment', 'students'],
            properties: {
              idDepartment: { type: 'number', description: 'Identifiant du département auquel rattacher les étudiants' },
              students: {
                type: 'object',
                additionalProperties: {
                  type: 'array',
                  items: {
                    type: 'object',
                    required: ['numEtu', 'nom', 'prenom'],
                    properties: {
                      numEtu: { type: 'string', description: 'Numéro étudiant' },
                      nom: { type: 'string', description: 'Nom de l\'étudiant' },
                      prenom: { type: 'string', description: 'Prénom de l\'étudiant' },
                      email: { type: 'string', format: 'email', description: 'Email de l\'étudiant (optionnel)' }
                    }
                  }
                },
                description: 'Objet contenant les étudiants à importer, groupés par formation. La clé est le nom de la formation et la valeur est un tableau d\'étudiants.'
              }
            }
          }
        }
      }
    },
    responses: {
      201: {
        description: 'Les étudiants ont été importés avec succès.',
        content: {
          'application/json': {
            schema: {
              type: 'object',
              properties: {
                createdStudents: { type: 'number', description: 'Nombre d\'étudiants créés' }
              }
            }
          }
        }
      },
      400: { description: 'Les données fournies sont invalides.' },
      403: { description: 'Forbidden' }
    }
  }
})

export default defineEventHandler(async (event) => {
  const body = await readValidatedBody(event, schema.parse)
  await checkAuthWithDepartmentsCheck(event, body.idDepartment, [UserRole.Secretary])

  const department = await prisma.departement.findUnique({
    where: { idDepartement: body.idDepartment },
    select: { idDepartement: true, nom: true, anneeActuelle: true }
  })
  if (!department) throw createError({ statusCode: 400, message: 'Departement not found.' })

  let createdStudents = 0
  for (const [formationName, students] of Object.entries(body.students)) {
    let formation = await prisma.formation.findFirst({
      where: {
        idDepartement: body.idDepartment,
        nomFormation: formationName
      }
    })

    if (!formation) {
      formation = await prisma.formation.create({
        data: {
          nomFormation: formationName,
          idDepartement: department.idDepartement,
          alternance: formationName.endsWith('APP')
        }
      })
    }

    await prisma.$transaction(async (tx) => {
      const data = await tx.etudiant.createMany({
        data: students.map(student => ({
          numEtu: student.numEtu,
          nom: student.nom,
          prenom: student.prenom,
          email: student.email ?? null
        })),
        skipDuplicates: true
      })

      await tx.inscription.createMany({
        data: students.map(({ numEtu }) => ({
          numEtu,
          idFormation: formation.idFormation,
          annee: department.anneeActuelle
        })),
        skipDuplicates: true
      })

      await tx.auth.createMany({
        data: await Promise.all(
          students.map(async ({ numEtu }) => ({
            numEtu,
            login: numEtu,
            password: await hashPassword(numEtu)
          }))
        ),
        skipDuplicates: true
      })

      createdStudents += data.count
    })
  }

  setResponseStatus(event, 201)
  return { createdStudents }
})
