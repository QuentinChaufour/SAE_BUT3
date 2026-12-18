-- DropForeignKey
ALTER TABLE "DepartementTag" DROP CONSTRAINT "DepartementTag_idDepartement_fkey";

-- DropForeignKey
ALTER TABLE "DepartementTagRecherche" DROP CONSTRAINT "DepartementTagRecherche_idTag_fkey";

-- AddForeignKey
ALTER TABLE "DepartementTag" ADD CONSTRAINT "DepartementTag_idDepartement_fkey" FOREIGN KEY ("idDepartement") REFERENCES "Departement"("idDepartement") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "DepartementTagRecherche" ADD CONSTRAINT "DepartementTagRecherche_idTag_fkey" FOREIGN KEY ("idTag") REFERENCES "DepartementTag"("idTag") ON DELETE CASCADE ON UPDATE NO ACTION;
