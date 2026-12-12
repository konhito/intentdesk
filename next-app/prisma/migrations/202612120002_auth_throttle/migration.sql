CREATE TABLE "auth_throttle" (
  "key" TEXT NOT NULL PRIMARY KEY,
  "hits" INTEGER NOT NULL DEFAULT 1,
  "expiresAt" TIMESTAMP(3) NOT NULL
);
CREATE INDEX "auth_throttle_expiresAt_idx" ON "auth_throttle"("expiresAt");
