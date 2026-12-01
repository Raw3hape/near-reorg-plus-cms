-- AlterTable
ALTER TABLE "ContactMessage" ADD COLUMN     "spam" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "spamReason" TEXT;

-- CreateIndex
CREATE INDEX "ContactMessage_spam_archivedAt_createdAt_idx" ON "ContactMessage"("spam", "archivedAt", "createdAt");
