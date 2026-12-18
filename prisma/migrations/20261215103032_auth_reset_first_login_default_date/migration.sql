-- AlterTable
ALTER TABLE "Auth" ADD COLUMN     "resetPasswordProchainLogin" BOOLEAN NOT NULL DEFAULT true;

-- AlterTable
ALTER TABLE "Inscription" ALTER COLUMN "dateInscription" SET DEFAULT CURRENT_TIMESTAMP;
