-- CreateTable
CREATE TABLE "Routes" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "region" TEXT NOT NULL,
    "minDays" INTEGER NOT NULL,
    "maxDays" INTEGER NOT NULL,
    "difficulty" "Difficulty",
    "bestSeasons" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "permitIds" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "summary" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Routes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RouteStops" (
    "id" TEXT NOT NULL,
    "routeId" TEXT NOT NULL,
    "order" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "lat" DOUBLE PRECISION,
    "lon" DOUBLE PRECISION,
    "altitudeM" INTEGER,
    "sleepAltitudeM" INTEGER,

    CONSTRAINT "RouteStops_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PermitRules" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "appliesTo" TEXT NOT NULL,
    "feeNpr" INTEGER NOT NULL,
    "guideRequired" BOOLEAN NOT NULL DEFAULT false,
    "validFrom" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "validTo" TIMESTAMP(3),

    CONSTRAINT "PermitRules_pkey" PRIMARY KEY ("id")
);

-- AddForeignKey
ALTER TABLE "RouteStops" ADD CONSTRAINT "RouteStops_routeId_fkey" FOREIGN KEY ("routeId") REFERENCES "Routes"("id") ON DELETE CASCADE ON UPDATE CASCADE;

