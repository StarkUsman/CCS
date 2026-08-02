-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_Purchase" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "customerId" INTEGER NOT NULL,
    "cropTypeId" INTEGER NOT NULL,
    "date" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "vehicleNumber" TEXT,
    "scaleType" TEXT NOT NULL DEFAULT 'PLATFORM',
    "weightPerBag" REAL,
    "numberOfBags" INTEGER,
    "extraBagWeight" REAL,
    "kaatKg" REAL NOT NULL DEFAULT 0,
    "vibrationCutKg" REAL NOT NULL DEFAULT 0,
    "vibrationOverride" BOOLEAN NOT NULL DEFAULT false,
    "rawWeightKg" REAL NOT NULL DEFAULT 0,
    "weightKg" REAL NOT NULL,
    "weightMonds" REAL NOT NULL,
    "pricePerMond" REAL NOT NULL,
    "transportCost" REAL NOT NULL DEFAULT 0,
    "netBill" REAL NOT NULL,
    "isDirect" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Purchase_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "Purchase_cropTypeId_fkey" FOREIGN KEY ("cropTypeId") REFERENCES "CropType" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
INSERT INTO "new_Purchase" ("createdAt", "cropTypeId", "customerId", "date", "extraBagWeight", "id", "kaatKg", "netBill", "numberOfBags", "pricePerMond", "rawWeightKg", "scaleType", "transportCost", "updatedAt", "vehicleNumber", "vibrationCutKg", "vibrationOverride", "weightKg", "weightMonds", "weightPerBag") SELECT "createdAt", "cropTypeId", "customerId", "date", "extraBagWeight", "id", "kaatKg", "netBill", "numberOfBags", "pricePerMond", "rawWeightKg", "scaleType", "transportCost", "updatedAt", "vehicleNumber", "vibrationCutKg", "vibrationOverride", "weightKg", "weightMonds", "weightPerBag" FROM "Purchase";
DROP TABLE "Purchase";
ALTER TABLE "new_Purchase" RENAME TO "Purchase";
CREATE INDEX "Purchase_customerId_idx" ON "Purchase"("customerId");
CREATE INDEX "Purchase_cropTypeId_idx" ON "Purchase"("cropTypeId");
CREATE INDEX "Purchase_date_idx" ON "Purchase"("date");
CREATE TABLE "new_Sale" (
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
    "isDirect" BOOLEAN NOT NULL DEFAULT false,
    "sourcePurchaseId" INTEGER,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Sale_buyerId_fkey" FOREIGN KEY ("buyerId") REFERENCES "Buyer" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "Sale_cropTypeId_fkey" FOREIGN KEY ("cropTypeId") REFERENCES "CropType" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "Sale_sourcePurchaseId_fkey" FOREIGN KEY ("sourcePurchaseId") REFERENCES "Purchase" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
INSERT INTO "new_Sale" ("buyerId", "createdAt", "cropTypeId", "date", "driverName", "id", "kaatKg", "moistureLossKg", "netAmount", "netWeightKg", "netWeightMonds", "pricePerMond", "updatedAt", "vehicleNumber", "weightKg", "weightMonds") SELECT "buyerId", "createdAt", "cropTypeId", "date", "driverName", "id", "kaatKg", "moistureLossKg", "netAmount", "netWeightKg", "netWeightMonds", "pricePerMond", "updatedAt", "vehicleNumber", "weightKg", "weightMonds" FROM "Sale";
DROP TABLE "Sale";
ALTER TABLE "new_Sale" RENAME TO "Sale";
CREATE UNIQUE INDEX "Sale_sourcePurchaseId_key" ON "Sale"("sourcePurchaseId");
CREATE INDEX "Sale_buyerId_idx" ON "Sale"("buyerId");
CREATE INDEX "Sale_cropTypeId_idx" ON "Sale"("cropTypeId");
CREATE INDEX "Sale_date_idx" ON "Sale"("date");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
