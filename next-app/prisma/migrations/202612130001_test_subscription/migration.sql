-- CreateTable
CREATE TABLE "test_subscription" (
    "userId" TEXT NOT NULL,
    "customerId" TEXT,
    "subscriptionId" TEXT,
    "status" TEXT NOT NULL DEFAULT 'none',
    "currentPeriodEnd" TIMESTAMP(3),
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "test_subscription_pkey" PRIMARY KEY ("userId")
);

-- CreateIndex
CREATE UNIQUE INDEX "test_subscription_subscriptionId_key" ON "test_subscription"("subscriptionId");

-- CreateIndex
CREATE INDEX "test_subscription_customerId_idx" ON "test_subscription"("customerId");

-- AddForeignKey
ALTER TABLE "test_subscription" ADD CONSTRAINT "test_subscription_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;
