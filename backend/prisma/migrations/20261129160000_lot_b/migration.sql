-- AlterTable
ALTER TABLE "Entreprise" ADD COLUMN     "siret" TEXT,
ADD COLUMN     "siretNomOfficiel" TEXT,
ADD COLUMN     "siretVerifie" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "Offre" ADD COLUMN     "misEnAvant" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "misEnAvantJusqu" TIMESTAMP(3),
ADD COLUMN     "photoRefusee" BOOLEAN NOT NULL DEFAULT false;

-- CreateIndex
CREATE UNIQUE INDEX "Entreprise_siret_key" ON "Entreprise"("siret");
