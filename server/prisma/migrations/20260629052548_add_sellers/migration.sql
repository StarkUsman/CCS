-- CreateTable
CREATE TABLE "Seller" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "name" TEXT NOT NULL,
    "phone" TEXT,
    "address" TEXT,
    "balance" REAL NOT NULL DEFAULT 0,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "SellerPayment" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "sellerId" INTEGER NOT NULL,
    "accountId" INTEGER,
    "date" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "amount" REAL NOT NULL,
    "receivedFrom" TEXT,
    "description" TEXT,
    "photoPath" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "SellerPayment_sellerId_fkey" FOREIGN KEY ("sellerId") REFERENCES "Seller" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "SellerPayment_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "Account" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "SellerLedgerEntry" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "sellerId" INTEGER NOT NULL,
    "date" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "type" TEXT NOT NULL,
    "amount" REAL NOT NULL,
    "description" TEXT,
    "paymentId" INTEGER,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "SellerLedgerEntry_sellerId_fkey" FOREIGN KEY ("sellerId") REFERENCES "Seller" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "SellerLedgerEntry_paymentId_fkey" FOREIGN KEY ("paymentId") REFERENCES "SellerPayment" ("id") ON DELETE CASCADE ON UPDATE CASCADE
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
    "sellerPaymentId" INTEGER,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "AccountEntry_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "Account" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "AccountEntry_paymentId_fkey" FOREIGN KEY ("paymentId") REFERENCES "Payment" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "AccountEntry_sellerPaymentId_fkey" FOREIGN KEY ("sellerPaymentId") REFERENCES "SellerPayment" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
INSERT INTO "new_AccountEntry" ("accountId", "amount", "createdAt", "date", "description", "id", "paymentId", "type") SELECT "accountId", "amount", "createdAt", "date", "description", "id", "paymentId", "type" FROM "AccountEntry";
DROP TABLE "AccountEntry";
ALTER TABLE "new_AccountEntry" RENAME TO "AccountEntry";
CREATE UNIQUE INDEX "AccountEntry_paymentId_key" ON "AccountEntry"("paymentId");
CREATE UNIQUE INDEX "AccountEntry_sellerPaymentId_key" ON "AccountEntry"("sellerPaymentId");
CREATE INDEX "AccountEntry_accountId_idx" ON "AccountEntry"("accountId");
CREATE INDEX "AccountEntry_date_idx" ON "AccountEntry"("date");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

-- CreateIndex
CREATE INDEX "Seller_name_idx" ON "Seller"("name");

-- CreateIndex
CREATE INDEX "SellerPayment_sellerId_idx" ON "SellerPayment"("sellerId");

-- CreateIndex
CREATE INDEX "SellerPayment_accountId_idx" ON "SellerPayment"("accountId");

-- CreateIndex
CREATE INDEX "SellerPayment_date_idx" ON "SellerPayment"("date");

-- CreateIndex
CREATE UNIQUE INDEX "SellerLedgerEntry_paymentId_key" ON "SellerLedgerEntry"("paymentId");

-- CreateIndex
CREATE INDEX "SellerLedgerEntry_sellerId_idx" ON "SellerLedgerEntry"("sellerId");

-- CreateIndex
CREATE INDEX "SellerLedgerEntry_date_idx" ON "SellerLedgerEntry"("date");
