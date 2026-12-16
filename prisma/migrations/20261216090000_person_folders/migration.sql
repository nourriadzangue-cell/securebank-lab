CREATE TABLE "PersonFolder" (
  "id" TEXT NOT NULL,
  "ownerId" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "email" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "PersonFolder_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "FolderDocument" (
  "id" TEXT NOT NULL,
  "folderId" TEXT NOT NULL,
  "fileName" TEXT NOT NULL,
  "contentType" TEXT NOT NULL,
  "size" INTEGER NOT NULL,
  "data" BYTEA NOT NULL,
  "uploadedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "FolderDocument_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "PersonFolder_ownerId_updatedAt_idx" ON "PersonFolder"("ownerId", "updatedAt");
CREATE INDEX "FolderDocument_folderId_uploadedAt_idx" ON "FolderDocument"("folderId", "uploadedAt");
ALTER TABLE "PersonFolder" ADD CONSTRAINT "PersonFolder_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "FolderDocument" ADD CONSTRAINT "FolderDocument_folderId_fkey" FOREIGN KEY ("folderId") REFERENCES "PersonFolder"("id") ON DELETE CASCADE ON UPDATE CASCADE;
