-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "ListingType" AS ENUM ('hotel', 'trekking', 'travel');

-- CreateEnum
CREATE TYPE "HotelCategory" AS ENUM ('hotel', 'homestay');

-- CreateEnum
CREATE TYPE "Difficulty" AS ENUM ('easy', 'moderate', 'hard', 'extreme');

-- CreateEnum
CREATE TYPE "CreatedBy" AS ENUM ('agent', 'traveller');

-- CreateEnum
CREATE TYPE "TripStatus" AS ENUM ('pending', 'active', 'completed');

-- CreateTable
CREATE TABLE "HamroAgents" (
    "id" TEXT NOT NULL,
    "fullName" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "password" TEXT NOT NULL,
    "location" TEXT,
    "phoneNo" TEXT,
    "companyName" TEXT,
    "bio" TEXT,
    "profileImage" TEXT,
    "coverImage" TEXT,
    "website" TEXT,
    "socialLinks" JSONB NOT NULL DEFAULT '{"facebook":"","twitter":"","instagram":"","linkedin":""}',
    "verified" BOOLEAN NOT NULL DEFAULT false,
    "role" TEXT NOT NULL DEFAULT 'agent',
    "panNumber" TEXT,
    "legalCompanyName" TEXT,
    "companyOwner" TEXT,
    "ownerContactNo" TEXT,
    "panImage" TEXT,
    "citizenshipImage" TEXT,
    "serviceTypes" JSONB,
    "citizenshipNumber" TEXT,
    "citizenshipDistrict" TEXT,
    "citizenshipIssueDate" TEXT,
    "gender" TEXT,
    "verificationStatus" TEXT NOT NULL DEFAULT 'pending',
    "parentAgentId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "HamroAgents_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "HamroTravellers" (
    "id" TEXT NOT NULL,
    "fullName" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "password" TEXT,
    "contactNumber" TEXT,
    "role" TEXT NOT NULL DEFAULT 'traveller',
    "bookmarks" JSONB NOT NULL DEFAULT '[]',
    "savedItineraries" JSONB NOT NULL DEFAULT '[]',
    "googleId" TEXT,
    "authProvider" TEXT NOT NULL DEFAULT 'local',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "HamroTravellers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Listings" (
    "id" TEXT NOT NULL,
    "agentId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "type" "ListingType" NOT NULL,
    "price" DECIMAL(10,2) NOT NULL,
    "offers" TEXT,
    "duration" INTEGER NOT NULL DEFAULT 1,
    "images" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "totalRooms" INTEGER NOT NULL DEFAULT 0,
    "acRooms" INTEGER NOT NULL DEFAULT 0,
    "nonAcRooms" INTEGER NOT NULL DEFAULT 0,
    "familyRooms" INTEGER NOT NULL DEFAULT 0,
    "coupleRooms" INTEGER NOT NULL DEFAULT 0,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "companyName" TEXT,
    "amenities" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "itinerary" JSONB NOT NULL DEFAULT '[]',
    "hotelCategory" "HotelCategory" NOT NULL DEFAULT 'hotel',
    "acPrice" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "nonAcPrice" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "familyPrice" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "couplePrice" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "difficulty" "Difficulty",
    "bestSeasons" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "location" TEXT,
    "maxGroupSize" INTEGER,
    "minAge" INTEGER DEFAULT 0,
    "tags" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "avgRating" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "reviewCount" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Listings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Bookings" (
    "id" TEXT NOT NULL,
    "listingId" TEXT,
    "agentId" TEXT,
    "travellerId" TEXT,
    "guestName" TEXT NOT NULL,
    "guestEmail" TEXT,
    "guestPhone" TEXT,
    "bookingType" TEXT NOT NULL,
    "startDate" DATE NOT NULL,
    "endDate" DATE,
    "roomCount" INTEGER NOT NULL DEFAULT 1,
    "roomType" TEXT,
    "roomSelection" JSONB NOT NULL DEFAULT '{}',
    "guideName" TEXT,
    "totalAmount" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "advanceAmount" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "paymentStatus" TEXT NOT NULL DEFAULT 'pending',
    "idType" TEXT,
    "idNumber" TEXT,
    "otherIdType" TEXT,
    "serialId" TEXT,
    "status" TEXT NOT NULL DEFAULT 'confirmed',
    "notes" TEXT,
    "companyName" TEXT,
    "createdBy" "CreatedBy" NOT NULL DEFAULT 'agent',
    "tripStatus" "TripStatus" NOT NULL DEFAULT 'pending',
    "checklist" JSONB NOT NULL DEFAULT '[]',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Bookings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Reviews" (
    "id" TEXT NOT NULL,
    "listingId" TEXT NOT NULL,
    "travellerId" TEXT,
    "customerName" TEXT NOT NULL,
    "rating" INTEGER NOT NULL,
    "message" TEXT NOT NULL,
    "serviceType" TEXT,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "companyName" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Reviews_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Guides" (
    "id" TEXT NOT NULL,
    "fullName" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "phoneNo" TEXT NOT NULL,
    "experienceYears" INTEGER NOT NULL,
    "profileImage" TEXT,
    "certificateImage" TEXT NOT NULL,
    "certificateExpiry" DATE NOT NULL,
    "agentId" TEXT NOT NULL,
    "companyName" TEXT NOT NULL,
    "lastAlertSent" DATE,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Guides_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Messages" (
    "id" TEXT NOT NULL,
    "companyName" TEXT NOT NULL,
    "travellerId" TEXT,
    "agentId" TEXT,
    "senderRole" TEXT NOT NULL DEFAULT 'traveller',
    "customerName" TEXT NOT NULL,
    "customerEmail" TEXT NOT NULL,
    "subject" TEXT,
    "message" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'unread',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Messages_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Notifications" (
    "id" TEXT NOT NULL,
    "companyName" TEXT,
    "travellerId" TEXT,
    "agentId" TEXT,
    "type" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "isRead" BOOLEAN NOT NULL DEFAULT false,
    "targetId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Notifications_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ActivityLogs" (
    "id" TEXT NOT NULL,
    "agentId" TEXT,
    "agentName" TEXT,
    "travellerId" TEXT,
    "travellerName" TEXT,
    "companyName" TEXT,
    "action" TEXT NOT NULL,
    "details" TEXT NOT NULL,
    "targetId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ActivityLogs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Followers" (
    "id" TEXT NOT NULL,
    "agentId" TEXT NOT NULL,
    "travellerId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Followers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ListingViews" (
    "id" TEXT NOT NULL,
    "listingId" TEXT NOT NULL,
    "sessionId" TEXT NOT NULL,
    "userId" TEXT,
    "userRole" TEXT,
    "listingType" TEXT,
    "listingLocation" TEXT,
    "listingTags" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "listingDifficulty" TEXT,
    "listingPrice" DOUBLE PRECISION,
    "viewCount" INTEGER NOT NULL DEFAULT 1,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ListingViews_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "UserPreferences" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "userRole" TEXT NOT NULL DEFAULT 'traveller',
    "preferredTypes" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "preferredDifficulties" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "preferredTags" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "preferredLocations" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "avgSpend" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "sampleSize" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "UserPreferences_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "HamroAgents_email_key" ON "HamroAgents"("email");

-- CreateIndex
CREATE UNIQUE INDEX "HamroTravellers_email_key" ON "HamroTravellers"("email");

-- CreateIndex
CREATE INDEX "ListingViews_sessionId_idx" ON "ListingViews"("sessionId");

-- CreateIndex
CREATE INDEX "ListingViews_userId_idx" ON "ListingViews"("userId");

-- CreateIndex
CREATE INDEX "ListingViews_listingId_idx" ON "ListingViews"("listingId");

-- CreateIndex
CREATE UNIQUE INDEX "UserPreferences_userId_key" ON "UserPreferences"("userId");

-- AddForeignKey
ALTER TABLE "Listings" ADD CONSTRAINT "Listings_agentId_fkey" FOREIGN KEY ("agentId") REFERENCES "HamroAgents"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Bookings" ADD CONSTRAINT "Bookings_listingId_fkey" FOREIGN KEY ("listingId") REFERENCES "Listings"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Bookings" ADD CONSTRAINT "Bookings_agentId_fkey" FOREIGN KEY ("agentId") REFERENCES "HamroAgents"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Bookings" ADD CONSTRAINT "Bookings_travellerId_fkey" FOREIGN KEY ("travellerId") REFERENCES "HamroTravellers"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Reviews" ADD CONSTRAINT "Reviews_listingId_fkey" FOREIGN KEY ("listingId") REFERENCES "Listings"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Reviews" ADD CONSTRAINT "Reviews_travellerId_fkey" FOREIGN KEY ("travellerId") REFERENCES "HamroTravellers"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Guides" ADD CONSTRAINT "Guides_agentId_fkey" FOREIGN KEY ("agentId") REFERENCES "HamroAgents"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Notifications" ADD CONSTRAINT "Notifications_agentId_fkey" FOREIGN KEY ("agentId") REFERENCES "HamroAgents"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Notifications" ADD CONSTRAINT "Notifications_travellerId_fkey" FOREIGN KEY ("travellerId") REFERENCES "HamroTravellers"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Followers" ADD CONSTRAINT "Followers_agentId_fkey" FOREIGN KEY ("agentId") REFERENCES "HamroAgents"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Followers" ADD CONSTRAINT "Followers_travellerId_fkey" FOREIGN KEY ("travellerId") REFERENCES "HamroTravellers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ListingViews" ADD CONSTRAINT "ListingViews_listingId_fkey" FOREIGN KEY ("listingId") REFERENCES "Listings"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

