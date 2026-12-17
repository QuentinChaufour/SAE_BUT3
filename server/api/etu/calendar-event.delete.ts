export default defineEventHandler(async (event) => {

  const query = getQuery(event);
  const q_idSoutenance = Number(query.idSoutenance ?? 0) // N'est pas constant

  const delSoutenanceStage = await prisma.soutenanceStage.deleteMany({
    where: {
      idSoutenance: q_idSoutenance,
    },
  });

  const delSoutenanceProf = await prisma.enseignantSoutenance.deleteMany({
    where: {
      idSoutenance: q_idSoutenance,
    },
  })

  const delSoutenance = await prisma.soutenance.deleteMany({
    where: {
      idSoutenance: q_idSoutenance,
    },
  })

  return { del: true };
});
