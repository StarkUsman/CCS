-- AlterTable: Settings gains configurable kaat per bag
ALTER TABLE "Settings" ADD COLUMN "kaatKgPerBag" REAL NOT NULL DEFAULT 1;

-- RedefineTable: Purchase — add scale-type fields, drop miscChargesPerMond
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

INSERT INTO "new_Purchase" ("id", "customerId", "cropTypeId", "date", "weightKg", "weightMonds", "pricePerMond", "transportCost", "netBill", "createdAt", "updatedAt", "rawWeightKg")
SELECT "id", "customerId", "cropTypeId", "date", "weightKg", "weightMonds", "pricePerMond", "transportCost", "netBill", "createdAt", "updatedAt", "weightKg"
FROM "Purchase";

DROP TABLE "Purchase";
ALTER TABLE "new_Purchase" RENAME TO "Purchase";

CREATE INDEX "Purchase_customerId_idx" ON "Purchase"("customerId");
CREATE INDEX "Purchase_cropTypeId_idx" ON "Purchase"("cropTypeId");
CREATE INDEX "Purchase_date_idx" ON "Purchase"("date");

PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
