import { prisma } from '~~/server/utils/prisma'
import { Personnel_Role } from '~~/generated/prisma/client'

export default defineNitroPlugin(async () => {
  if (process.env.NODE_ENV !== 'production') return

  await prisma.$transaction(async (tx) => {
    const existingAdmin = await tx.personnel.findFirst({
      where: { role: Personnel_Role.admin },
      select: { numPersonnel: true }
    })
    if (existingAdmin) return

    const login = 'p123456'
    const hashedPassword = await hashPassword('admin')

    await tx.personnel.create({
      data: {
        numPersonnel: login,
        nom: 'ADMIN',
        prenom: 'Admin',
        email: 'admin@example.com',
        role: Personnel_Role.admin
      }
    })

    await tx.auth.create({
      data: {
        login,
        password: hashedPassword,
        numPersonnel: login
      }
    })

    console.log('Initial admin user created with login:', login)
  })
})
