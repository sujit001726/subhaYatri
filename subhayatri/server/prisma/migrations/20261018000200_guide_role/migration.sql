-- AlterTable
ALTER TABLE "Bookings" ADD COLUMN     "guideId" TEXT;

-- AlterTable
ALTER TABLE "Guides" ADD COLUMN     "lastLoginAt" TIMESTAMP(3),
ADD COLUMN     "password" TEXT,
ADD COLUMN     "preferredLanguage" TEXT NOT NULL DEFAULT 'en',
ADD COLUMN     "role" TEXT NOT NULL DEFAULT 'guide',
ADD COLUMN     "verificationStatus" TEXT NOT NULL DEFAULT 'PENDING';

-- CreateIndex
CREATE UNIQUE INDEX "Guides_email_key" ON "Guides"("email");

-- AddForeignKey
ALTER TABLE "Bookings" ADD CONSTRAINT "Bookings_guideId_fkey" FOREIGN KEY ("guideId") REFERENCES "Guides"("id") ON DELETE SET NULL ON UPDATE CASCADE;

