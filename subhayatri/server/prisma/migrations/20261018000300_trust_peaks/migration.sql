-- CreateTable
CREATE TABLE "TrustScores" (
    "id" TEXT NOT NULL,
    "agentId" TEXT NOT NULL,
    "score" INTEGER NOT NULL DEFAULT 0,
    "breakdown" JSONB NOT NULL DEFAULT '{}',
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TrustScores_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Complaints" (
    "id" TEXT NOT NULL,
    "bookingId" TEXT NOT NULL,
    "travellerId" TEXT NOT NULL,
    "agentId" TEXT NOT NULL,
    "reason" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'OPEN',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Complaints_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PeakSightings" (
    "id" TEXT NOT NULL,
    "travellerId" TEXT NOT NULL,
    "peakName" TEXT NOT NULL,
    "heightM" INTEGER,
    "lat" DOUBLE PRECISION,
    "lon" DOUBLE PRECISION,
    "seenFrom" TEXT,
    "aiConfirmed" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PeakSightings_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "TrustScores_agentId_key" ON "TrustScores"("agentId");

-- CreateIndex
CREATE UNIQUE INDEX "Complaints_bookingId_key" ON "Complaints"("bookingId");

-- AddForeignKey
ALTER TABLE "TrustScores" ADD CONSTRAINT "TrustScores_agentId_fkey" FOREIGN KEY ("agentId") REFERENCES "HamroAgents"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Complaints" ADD CONSTRAINT "Complaints_bookingId_fkey" FOREIGN KEY ("bookingId") REFERENCES "Bookings"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Complaints" ADD CONSTRAINT "Complaints_travellerId_fkey" FOREIGN KEY ("travellerId") REFERENCES "HamroTravellers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Complaints" ADD CONSTRAINT "Complaints_agentId_fkey" FOREIGN KEY ("agentId") REFERENCES "HamroAgents"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PeakSightings" ADD CONSTRAINT "PeakSightings_travellerId_fkey" FOREIGN KEY ("travellerId") REFERENCES "HamroTravellers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

