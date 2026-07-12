-- CreateTable
CREATE TABLE "Sale" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "buyerId" INTEGER NOT NULL,
    "cropTypeId" INTEGER NOT NULL,
    "date" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "vehicleNumber" TEXT,
    "driverName" TEXT,
    "weightKg" REAL NOT NULL,
    "weightMonds" REAL NOT NULL,
    "kaatKg" REAL NOT NULL DEFAULT 0,
    "moistureLossKg" REAL NOT NULL DEFAULT 0,
    "netWeightKg" REAL NOT NULL,
    "netWeightMonds" REAL NOT NULL,
    "pricePerMond" REAL NOT NULL,
    "netAmount" REAL NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Sale_buyerId_fkey" FOREIGN KEY ("buyerId") REFERENCES "Buyer" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "Sale_cropTypeId_fkey" FOREIGN KEY ("cropTypeId") REFERENCES "CropType" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_BuyerLedgerEntry" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "buyerId" INTEGER NOT NULL,
    "date" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "type" TEXT NOT NULL,
    "amount" REAL NOT NULL,
    "description" TEXT,
    "paymentId" INTEGER,
    "saleId" INTEGER,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "BuyerLedgerEntry_buyerId_fkey" FOREIGN KEY ("buyerId") REFERENCES "Buyer" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "BuyerLedgerEntry_paymentId_fkey" FOREIGN KEY ("paymentId") REFERENCES "BuyerPayment" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "BuyerLedgerEntry_saleId_fkey" FOREIGN KEY ("saleId") REFERENCES "Sale" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
INSERT INTO "new_BuyerLedgerEntry" ("amount", "buyerId", "createdAt", "date", "description", "id", "paymentId", "type") SELECT "amount", "buyerId", "createdAt", "date", "description", "id", "paymentId", "type" FROM "BuyerLedgerEntry";
DROP TABLE "BuyerLedgerEntry";
ALTER TABLE "new_BuyerLedgerEntry" RENAME TO "BuyerLedgerEntry";
CREATE UNIQUE INDEX "BuyerLedgerEntry_paymentId_key" ON "BuyerLedgerEntry"("paymentId");
CREATE UNIQUE INDEX "BuyerLedgerEntry_saleId_key" ON "BuyerLedgerEntry"("saleId");
CREATE INDEX "BuyerLedgerEntry_buyerId_idx" ON "BuyerLedgerEntry"("buyerId");
CREATE INDEX "BuyerLedgerEntry_date_idx" ON "BuyerLedgerEntry"("date");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

-- CreateIndex
CREATE INDEX "Sale_buyerId_idx" ON "Sale"("buyerId");

-- CreateIndex
CREATE INDEX "Sale_cropTypeId_idx" ON "Sale"("cropTypeId");

-- CreateIndex
CREATE INDEX "Sale_date_idx" ON "Sale"("date");
