import { email } from "zod/v4";

export default defineEventHandler(async () => {
  // Sécurité : jamais en production
  if (!import.meta.dev) {
    throw createError({ statusCode: 404 });
  }

  const soutenanceBD = await prisma.soutenance.create({
    data: {
      idSalle: 1,
      annee: "2026",
      dateFin: new Date("2026-12-16T11:30:00+01:00"),
      dateDebut: new Date("2026-12-16T11:00:00+01:00"),
    },
  });

  const soutenanceStageBD = await prisma.soutenanceStage.create({
    data: {
      idSoutenance: soutenanceBD.idSoutenance,
      idStage: 1,
    },
  });

  const enseignantSoutenanceBD = await prisma.enseignantSoutenance.create({
    data: {
      idSoutenance: soutenanceBD.idSoutenance,
      numEnseignant: "p562378",
    },
  });



  // const tuteurBD = await prisma.tuteurEntreprise.create({
  //   data: {
  //     idEntreprise: 3,
  //     idTuteurEntreprise: 3,
  //     email: "gerome@tuteur.com",
  //     telephone: "07 47 11 09 62",
  //     prenom: "Gerome",
  //     nom: "Martin",
  //   },
  // });

  // const user = await prisma.etudiant.create({
  //   data: {
  //     numEtu: "o22403492",
  //     nom: "Martinez",
  //     prenom: "Martino",
  //     email: "martino@etu.fr",
  //     Auth: {
  //       create: {
  //         login: "o22403492",
  //         password: await hashPassword("wxcvbnwx"),
  //       },
  //     },
  //   },
  //   include: { Auth: true },
  // });

  // const stageBD = await prisma.stage.create({
  //   data: {
  //     confidentielle: false,
  //     idTuteurEntreprise: 3, //
  //     idStage: 3,
  //     description: "Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor incididunt ut labore et dolore magna aliqua. Ut enim ad minim veniam, quis nostrud exercitation ullamco laboris nisi ut aliquip ex ea commodo consequat.",
  //     numEnseignant: null, //
  //     annee: "2026", //
  //     numEtu: "o22403492", //
  //     titre: "Stage Développeur Full-Stack (Java / React)",
  //     dateFin: new Date("2026-06-20"),
  //     dateDebut: new Date("2026-04-06"),
  //     type: "stage",
  //   },
  // });

  // return { soutenanceBD, soutenanceStageBD, enseignantSoutenanceBD };

  const soutenanceSupprimee = await prisma.$transaction(async (tx) => {
  await tx.soutenanceStage.deleteMany({
    where: { idSoutenance: 10 },
  });

  await tx.enseignantSoutenance.deleteMany({
    where: { idSoutenance: 10 },
  });

  return tx.soutenance.delete({
    where: { idSoutenance: 10
     },
  });
});

return soutenanceSupprimee;

});
