-- Admin accounts. Everyone else stays "user".
ALTER TABLE "user" ADD COLUMN "role" TEXT NOT NULL DEFAULT 'user';
