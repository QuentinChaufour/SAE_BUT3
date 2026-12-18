import { prisma } from '~~/server/utils/prisma'
import UserRole from '~~/shared/types/role'
import { checkAuthWithDepartmentsCheck } from '~~/server/utils/middleware'
import { studentWithFormationSchema } from '~~/shared/schemas/student'

defineRouteMeta({
  openAPI: {
    tags: ['students'],
    description: 'Créer un étudiant avec son inscription et son compte d\'authentification.',
    requestBody: {
      required: true,
      content: {
        'application/json': {
          schema: {
            type: 'object',
            required: ['numEtu', 'nom', 'prenom', 'idFormation'],
            properties: {
              numEtu: { type: 'string', description: 'Numéro de l\'étudiant' },
              nom: { type: 'string', description: 'Nom de l\'étudiant' },
              prenom: { type: 'string', description: 'Prénom de l\'étudiant' },
              email: { type: 'string', format: 'email', description: 'Email de l\'étudiant' },
              idFormation: { type: 'number', description: 'Identifiant de la formation' }
            }
          }
        }
      }
    },
    responses: {
      201: {
        description: 'L\'étudiant créé.',
        content: {
          'application/json': {
            schema: {
              type: 'object',
              properties: {
                numPersonnel: { type: 'string' },
                nom: { type: 'string' },
                prenom: { type: 'string' },
                email: { type: 'string', format: 'email' }
              }
            }
          }
        }
      },
      400: { description: 'Les données fournies sont invalides.' },
      403: { description: 'Forbidden' },
      409: { description: 'Ce numéro étudiant existe déjà.' }
    }
  }
})

export default defineEventHandler(async (event) => {
  const body = await readValidatedBody(event, studentWithFormationSchema.parse)

  const formation = await prisma.formation.findUnique({
    where: { idFormation: body.idFormation },
    select: {
      idDepartement: true,
      Departement: { select: { anneeActuelle: true } }
    }
  })
  if (!formation) throw createError({ statusCode: 400, message: 'Formation not found.' })

  await checkAuthWithDepartmentsCheck(event, formation.idDepartement, [UserRole.Secretary])

  const existing = await prisma.inscription.count({
    where: {
      numEtu: body.numEtu,
      idFormation: body.idFormation,
      annee: formation.Departement.anneeActuelle
    }
  })

  if (existing) {
    throw createError({
      statusCode: 409,
      message: 'Student with this numEtu and formation already exists.'
    })
  }

  const created = await prisma.$transaction(async (tx) => {
    let student = await tx.etudiant.findUnique({ where: { numEtu: body.numEtu } })
    if (!student) {
      student = await tx.etudiant.create({
        data: {
          numEtu: body.numEtu,
          nom: body.nom,
          prenom: body.prenom,
          email: body.email
        }
      })

      await tx.auth.create({
        data: {
          login: body.numEtu,
          password: await hashPassword(body.numEtu),
          numEtu: body.numEtu
        }
      })
    }

    await tx.inscription.create({
      data: {
        numEtu: body.numEtu,
        idFormation: body.idFormation,
        annee: formation.Departement.anneeActuelle
      }
    })

    return student
  })

  setResponseStatus(event, 201)
  return created
})
