-- CreateTable
CREATE TABLE "AccountTransfer" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "fromAccountId" INTEGER NOT NULL,
    "toAccountId" INTEGER NOT NULL,
    "date" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "amount" REAL NOT NULL,
    "description" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "AccountTransfer_fromAccountId_fkey" FOREIGN KEY ("fromAccountId") REFERENCES "Account" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "AccountTransfer_toAccountId_fkey" FOREIGN KEY ("toAccountId") REFERENCES "Account" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_AccountEntry" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "accountId" INTEGER NOT NULL,
    "date" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "type" TEXT NOT NULL,
    "amount" REAL NOT NULL,
    "description" TEXT,
    "paymentId" INTEGER,
    "buyerPaymentId" INTEGER,
    "transferId" INTEGER,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "AccountEntry_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "Account" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "AccountEntry_paymentId_fkey" FOREIGN KEY ("paymentId") REFERENCES "Payment" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "AccountEntry_buyerPaymentId_fkey" FOREIGN KEY ("buyerPaymentId") REFERENCES "BuyerPayment" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "AccountEntry_transferId_fkey" FOREIGN KEY ("transferId") REFERENCES "AccountTransfer" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
INSERT INTO "new_AccountEntry" ("accountId", "amount", "buyerPaymentId", "createdAt", "date", "description", "id", "paymentId", "type") SELECT "accountId", "amount", "buyerPaymentId", "createdAt", "date", "description", "id", "paymentId", "type" FROM "AccountEntry";
DROP TABLE "AccountEntry";
ALTER TABLE "new_AccountEntry" RENAME TO "AccountEntry";
CREATE UNIQUE INDEX "AccountEntry_paymentId_key" ON "AccountEntry"("paymentId");
CREATE UNIQUE INDEX "AccountEntry_buyerPaymentId_key" ON "AccountEntry"("buyerPaymentId");
CREATE INDEX "AccountEntry_accountId_idx" ON "AccountEntry"("accountId");
CREATE INDEX "AccountEntry_date_idx" ON "AccountEntry"("date");
CREATE INDEX "AccountEntry_transferId_idx" ON "AccountEntry"("transferId");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

-- CreateIndex
CREATE INDEX "AccountTransfer_fromAccountId_idx" ON "AccountTransfer"("fromAccountId");

-- CreateIndex
CREATE INDEX "AccountTransfer_toAccountId_idx" ON "AccountTransfer"("toAccountId");

-- CreateIndex
CREATE INDEX "AccountTransfer_date_idx" ON "AccountTransfer"("date");
