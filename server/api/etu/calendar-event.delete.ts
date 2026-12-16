export default defineEventHandler(async (event) => {

  const query = getQuery(event);
  const q_idSoutenance = Number(query.idSoutenance ?? 0) // N'est pas constant

  const delSoutenance = await prisma.soutenance.deleteMany({
    where: {
      idSoutenance: q_idSoutenance,
    },
  })

  // if (!delSoutenance) {
  //   throw createError({
  //     statusCode: 404,
  //     statusMessage: 'delSoutenance non supprimé'
  //   })
  // }

  const delSoutenanceStage = await prisma.soutenanceStage.deleteMany({
    where: {
      idSoutenance: q_idSoutenance,
    },
  });

  // if (!delSoutenanceStage) {
  //   throw createError({
  //     statusCode: 404,
  //     statusMessage: 'delSoutenanceStage non supprimé'
  //   })
  // }

  const delSoutenanceProf = await prisma.enseignantSoutenance.deleteMany({
    where: {
      idSoutenance: q_idSoutenance,
    },
  })

  // if (!delSoutenanceProf) {
  //   throw createError({
  //     statusCode: 404,
  //     statusMessage: 'delSoutenanceProf non supprimé'
  //   })
  // }

  return { del: true };
});
