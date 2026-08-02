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
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Purchase_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "Purchase_cropTypeId_fkey" FOREIGN KEY ("cropTypeId") REFERENCES "CropType" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
INSERT INTO "new_Purchase" ("createdAt", "cropTypeId", "customerId", "date", "extraBagWeight", "id", "kaatKg", "netBill", "numberOfBags", "pricePerMond", "rawWeightKg", "scaleType", "transportCost", "updatedAt", "vehicleNumber", "weightKg", "weightMonds", "weightPerBag") SELECT "createdAt", "cropTypeId", "customerId", "date", "extraBagWeight", "id", "kaatKg", "netBill", "numberOfBags", "pricePerMond", "rawWeightKg", "scaleType", "transportCost", "updatedAt", "vehicleNumber", "weightKg", "weightMonds", "weightPerBag" FROM "Purchase";
DROP TABLE "Purchase";
ALTER TABLE "new_Purchase" RENAME TO "Purchase";
CREATE INDEX "Purchase_customerId_idx" ON "Purchase"("customerId");
CREATE INDEX "Purchase_cropTypeId_idx" ON "Purchase"("cropTypeId");
CREATE INDEX "Purchase_date_idx" ON "Purchase"("date");
CREATE TABLE "new_Settings" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT DEFAULT 1,
    "maundKg" REAL NOT NULL DEFAULT 40,
    "kaatKgPerBag" REAL NOT NULL DEFAULT 1,
    "vibrationKgPer100Monds" REAL NOT NULL DEFAULT 10,
    "currency" TEXT NOT NULL DEFAULT 'PKR',
    "shopName" TEXT NOT NULL DEFAULT 'Commission Shop',
    "shopAddress" TEXT,
    "shopPhone" TEXT,
    "pinHash" TEXT NOT NULL,
    "defaultLanguage" TEXT NOT NULL DEFAULT 'en',
    "updatedAt" DATETIME NOT NULL
);
INSERT INTO "new_Settings" ("currency", "defaultLanguage", "id", "kaatKgPerBag", "maundKg", "pinHash", "shopAddress", "shopName", "shopPhone", "updatedAt") SELECT "currency", "defaultLanguage", "id", "kaatKgPerBag", "maundKg", "pinHash", "shopAddress", "shopName", "shopPhone", "updatedAt" FROM "Settings";
DROP TABLE "Settings";
ALTER TABLE "new_Settings" RENAME TO "Settings";
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
