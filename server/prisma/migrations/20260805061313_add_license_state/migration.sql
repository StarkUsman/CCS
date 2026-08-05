-- CreateTable
CREATE TABLE "LicenseState" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT DEFAULT 1,
    "installId" TEXT NOT NULL,
    "installedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "licenseKey" TEXT,
    "licenseId" TEXT,
    "customer" TEXT,
    "activatedAt" DATETIME,
    "lastSeenAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "tickCount" INTEGER NOT NULL DEFAULT 0,
    "tamper" BOOLEAN NOT NULL DEFAULT false,
    "tamperReason" TEXT,
    "sealHmac" TEXT NOT NULL,
    "updatedAt" DATETIME NOT NULL
);
