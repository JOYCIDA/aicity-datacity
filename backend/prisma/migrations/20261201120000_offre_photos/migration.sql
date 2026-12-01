-- CreateTable
CREATE TABLE "OffrePhoto" (
    "id" TEXT NOT NULL,
    "offreId" TEXT NOT NULL,
    "cle" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "ordre" INTEGER NOT NULL,
    "creeLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "OffrePhoto_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "OffrePhoto_offreId_ordre_idx" ON "OffrePhoto"("offreId", "ordre");

-- AddForeignKey
ALTER TABLE "OffrePhoto" ADD CONSTRAINT "OffrePhoto_offreId_fkey" FOREIGN KEY ("offreId") REFERENCES "Offre"("id") ON DELETE CASCADE ON UPDATE CASCADE;
