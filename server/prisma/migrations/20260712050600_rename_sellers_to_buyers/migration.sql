/*
  Warnings:

  - You are about to drop the `Seller` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `SellerLedgerEntry` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `SellerPayment` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the column `sellerPaymentId` on the `AccountEntry` table. All the data in the column will be lost.

*/
-- DropIndex
DROP INDEX "Seller_name_idx";

-- DropIndex
DROP INDEX "SellerLedgerEntry_date_idx";

-- DropIndex
DROP INDEX "SellerLedgerEntry_sellerId_idx";

-- DropIndex
DROP INDEX "SellerLedgerEntry_paymentId_key";

-- DropIndex
DROP INDEX "SellerPayment_date_idx";

-- DropIndex
DROP INDEX "SellerPayment_accountId_idx";

-- DropIndex
DROP INDEX "SellerPayment_sellerId_idx";

-- DropTable
PRAGMA foreign_keys=off;
DROP TABLE "Seller";
PRAGMA foreign_keys=on;

-- DropTable
PRAGMA foreign_keys=off;
DROP TABLE "SellerLedgerEntry";
PRAGMA foreign_keys=on;

-- DropTable
PRAGMA foreign_keys=off;
DROP TABLE "SellerPayment";
PRAGMA foreign_keys=on;

-- CreateTable
CREATE TABLE "Buyer" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "name" TEXT NOT NULL,
    "phone" TEXT,
    "address" TEXT,
    "balance" REAL NOT NULL DEFAULT 0,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "BuyerPayment" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "buyerId" INTEGER NOT NULL,
    "accountId" INTEGER,
    "date" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "amount" REAL NOT NULL,
    "receivedFrom" TEXT,
    "description" TEXT,
    "photoPath" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "BuyerPayment_buyerId_fkey" FOREIGN KEY ("buyerId") REFERENCES "Buyer" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "BuyerPayment_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "Account" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "BuyerLedgerEntry" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "buyerId" INTEGER NOT NULL,
    "date" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "type" TEXT NOT NULL,
    "amount" REAL NOT NULL,
    "description" TEXT,
    "paymentId" INTEGER,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "BuyerLedgerEntry_buyerId_fkey" FOREIGN KEY ("buyerId") REFERENCES "Buyer" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "BuyerLedgerEntry_paymentId_fkey" FOREIGN KEY ("paymentId") REFERENCES "BuyerPayment" ("id") ON DELETE CASCADE ON UPDATE CASCADE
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
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "AccountEntry_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "Account" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "AccountEntry_paymentId_fkey" FOREIGN KEY ("paymentId") REFERENCES "Payment" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "AccountEntry_buyerPaymentId_fkey" FOREIGN KEY ("buyerPaymentId") REFERENCES "BuyerPayment" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
INSERT INTO "new_AccountEntry" ("accountId", "amount", "createdAt", "date", "description", "id", "paymentId", "type") SELECT "accountId", "amount", "createdAt", "date", "description", "id", "paymentId", "type" FROM "AccountEntry";
DROP TABLE "AccountEntry";
ALTER TABLE "new_AccountEntry" RENAME TO "AccountEntry";
CREATE UNIQUE INDEX "AccountEntry_paymentId_key" ON "AccountEntry"("paymentId");
CREATE UNIQUE INDEX "AccountEntry_buyerPaymentId_key" ON "AccountEntry"("buyerPaymentId");
CREATE INDEX "AccountEntry_accountId_idx" ON "AccountEntry"("accountId");
CREATE INDEX "AccountEntry_date_idx" ON "AccountEntry"("date");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

-- CreateIndex
CREATE INDEX "Buyer_name_idx" ON "Buyer"("name");

-- CreateIndex
CREATE INDEX "BuyerPayment_buyerId_idx" ON "BuyerPayment"("buyerId");

-- CreateIndex
CREATE INDEX "BuyerPayment_accountId_idx" ON "BuyerPayment"("accountId");

-- CreateIndex
CREATE INDEX "BuyerPayment_date_idx" ON "BuyerPayment"("date");

-- CreateIndex
CREATE UNIQUE INDEX "BuyerLedgerEntry_paymentId_key" ON "BuyerLedgerEntry"("paymentId");

-- CreateIndex
CREATE INDEX "BuyerLedgerEntry_buyerId_idx" ON "BuyerLedgerEntry"("buyerId");

-- CreateIndex
CREATE INDEX "BuyerLedgerEntry_date_idx" ON "BuyerLedgerEntry"("date");
