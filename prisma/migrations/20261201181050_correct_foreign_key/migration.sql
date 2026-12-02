-- DropForeignKey
ALTER TABLE "RechercheStage" DROP CONSTRAINT "RechercheStage_idEntreprise_fkey";

-- DropForeignKey
ALTER TABLE "TuteurEntreprise" DROP CONSTRAINT "TuteurEntreprise_idEntreprise_fkey";

-- AddForeignKey
ALTER TABLE "RechercheStage" ADD CONSTRAINT "RechercheStage_idEntreprise_fkey" FOREIGN KEY ("idEntreprise") REFERENCES "Entreprise"("idEntreprise") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "TuteurEntreprise" ADD CONSTRAINT "TuteurEntreprise_idEntreprise_fkey" FOREIGN KEY ("idEntreprise") REFERENCES "Entreprise"("idEntreprise") ON DELETE CASCADE ON UPDATE NO ACTION;
