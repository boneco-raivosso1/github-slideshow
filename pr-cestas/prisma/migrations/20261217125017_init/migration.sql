-- CreateEnum
CREATE TYPE "CustomizationMode" AS ENUM ('EQUIVALENT_VALUE', 'REMOVAL_DISCOUNT', 'FREE_FIXED_PRICE');

-- CreateEnum
CREATE TYPE "KitType" AS ENUM ('CESTA_BASICA', 'KIT_CARNES', 'KIT_FRUTAS', 'KIT_VERDURAS', 'KIT_HORTIFRUTI', 'OUTRO');

-- CreateEnum
CREATE TYPE "CustomizationStatus" AS ENUM ('CONFIRMED', 'WHATSAPP_OPENED', 'APPROVED', 'CANCELED');

-- CreateEnum
CREATE TYPE "ItemChange" AS ENUM ('UNCHANGED', 'INCREASED', 'DECREASED', 'REMOVED', 'SUBSTITUTED', 'ADDED');

-- CreateTable
CREATE TABLE "AdminUser" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "failedLoginAttempts" INTEGER NOT NULL DEFAULT 0,
    "lockedUntil" TIMESTAMP(3),
    "lastLoginAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AdminUser_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AdminSession" (
    "id" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "adminUserId" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastUsedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "userAgent" TEXT,

    CONSTRAINT "AdminSession_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "StoreSettings" (
    "id" INTEGER NOT NULL DEFAULT 1,
    "storeName" TEXT NOT NULL DEFAULT 'PR Frutas e Verduras',
    "whatsappNumber" TEXT NOT NULL DEFAULT '',
    "footerNote" TEXT,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "StoreSettings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProductImage" (
    "id" TEXT NOT NULL,
    "data" BYTEA NOT NULL,
    "mimeType" TEXT NOT NULL,
    "size" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ProductImage_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Product" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "category" TEXT,
    "unit" TEXT NOT NULL DEFAULT 'unidade',
    "price" DECIMAL(10,2) NOT NULL,
    "icon" TEXT,
    "imageUrl" TEXT,
    "imageId" TEXT,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "allowAsAddition" BOOLEAN NOT NULL DEFAULT false,
    "maxQuantityPerOrder" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Product_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Basket" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "description" TEXT,
    "kitType" "KitType" NOT NULL DEFAULT 'CESTA_BASICA',
    "originalPrice" DECIMAL(10,2) NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "customizationMode" "CustomizationMode" NOT NULL DEFAULT 'EQUIVALENT_VALUE',
    "allowRemovals" BOOLEAN NOT NULL DEFAULT true,
    "allowIncreases" BOOLEAN NOT NULL DEFAULT true,
    "allowSubstitutions" BOOLEAN NOT NULL DEFAULT true,
    "allowExtraProducts" BOOLEAN NOT NULL DEFAULT false,
    "minTotalUnits" INTEGER,
    "maxTotalUnits" INTEGER,
    "valueTolerance" DECIMAL(10,2),
    "removalDiscountPercent" INTEGER NOT NULL DEFAULT 100,
    "maxDiscount" DECIMAL(10,2),
    "minFinalPrice" DECIMAL(10,2),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Basket_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BasketItem" (
    "id" TEXT NOT NULL,
    "basketId" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "quantity" INTEGER NOT NULL,
    "minQuantity" INTEGER NOT NULL DEFAULT 0,
    "maxQuantity" INTEGER,
    "substitutable" BOOLEAN NOT NULL DEFAULT true,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "BasketItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SubstitutionRule" (
    "id" TEXT NOT NULL,
    "basketId" TEXT,
    "fromProductId" TEXT NOT NULL,
    "toProductId" TEXT NOT NULL,
    "fromQuantity" INTEGER NOT NULL DEFAULT 1,
    "toQuantity" INTEGER NOT NULL DEFAULT 1,
    "extraCharge" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SubstitutionRule_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ShareLink" (
    "id" TEXT NOT NULL,
    "token" TEXT NOT NULL,
    "basketId" TEXT NOT NULL,
    "label" TEXT,
    "customerName" TEXT,
    "customerPhone" TEXT,
    "expiresAt" TIMESTAMP(3),
    "active" BOOLEAN NOT NULL DEFAULT true,
    "maxUses" INTEGER,
    "useCount" INTEGER NOT NULL DEFAULT 0,
    "lastUsedAt" TIMESTAMP(3),
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ShareLink_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Customer" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "phone" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Customer_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BasketCustomization" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "shareLinkId" TEXT NOT NULL,
    "basketId" TEXT NOT NULL,
    "customerId" TEXT NOT NULL,
    "status" "CustomizationStatus" NOT NULL DEFAULT 'CONFIRMED',
    "mode" "CustomizationMode" NOT NULL,
    "basketName" TEXT NOT NULL,
    "originalPrice" DECIMAL(10,2) NOT NULL,
    "originalItemsValue" DECIMAL(10,2) NOT NULL,
    "finalItemsValue" DECIMAL(10,2) NOT NULL,
    "discount" DECIMAL(10,2) NOT NULL,
    "surcharge" DECIMAL(10,2) NOT NULL,
    "substitutionFees" DECIMAL(10,2) NOT NULL,
    "finalPrice" DECIMAL(10,2) NOT NULL,
    "difference" DECIMAL(10,2) NOT NULL,
    "changes" JSONB NOT NULL,
    "notes" TEXT,
    "whatsappNumber" TEXT NOT NULL,
    "whatsappMessage" TEXT NOT NULL,
    "userAgent" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "whatsappOpenedAt" TIMESTAMP(3),
    "statusUpdatedAt" TIMESTAMP(3),

    CONSTRAINT "BasketCustomization_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CustomizationItem" (
    "id" TEXT NOT NULL,
    "customizationId" TEXT NOT NULL,
    "productId" TEXT,
    "productName" TEXT NOT NULL,
    "unit" TEXT NOT NULL,
    "unitPrice" DECIMAL(10,2) NOT NULL,
    "originalQuantity" INTEGER NOT NULL,
    "finalQuantity" INTEGER NOT NULL,
    "changeType" "ItemChange" NOT NULL,
    "replacedProductId" TEXT,
    "replacedProductName" TEXT,
    "replacedQuantity" INTEGER,
    "extraCharge" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "lineTotal" DECIMAL(10,2) NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "CustomizationItem_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "AdminUser_email_key" ON "AdminUser"("email");

-- CreateIndex
CREATE UNIQUE INDEX "AdminSession_tokenHash_key" ON "AdminSession"("tokenHash");

-- CreateIndex
CREATE INDEX "AdminSession_adminUserId_idx" ON "AdminSession"("adminUserId");

-- CreateIndex
CREATE INDEX "AdminSession_expiresAt_idx" ON "AdminSession"("expiresAt");

-- CreateIndex
CREATE INDEX "Product_active_idx" ON "Product"("active");

-- CreateIndex
CREATE UNIQUE INDEX "Basket_slug_key" ON "Basket"("slug");

-- CreateIndex
CREATE INDEX "BasketItem_basketId_idx" ON "BasketItem"("basketId");

-- CreateIndex
CREATE UNIQUE INDEX "BasketItem_basketId_productId_key" ON "BasketItem"("basketId", "productId");

-- CreateIndex
CREATE INDEX "SubstitutionRule_fromProductId_idx" ON "SubstitutionRule"("fromProductId");

-- CreateIndex
CREATE INDEX "SubstitutionRule_basketId_idx" ON "SubstitutionRule"("basketId");

-- CreateIndex
CREATE UNIQUE INDEX "ShareLink_token_key" ON "ShareLink"("token");

-- CreateIndex
CREATE INDEX "ShareLink_basketId_idx" ON "ShareLink"("basketId");

-- CreateIndex
CREATE INDEX "Customer_phone_idx" ON "Customer"("phone");

-- CreateIndex
CREATE UNIQUE INDEX "BasketCustomization_code_key" ON "BasketCustomization"("code");

-- CreateIndex
CREATE INDEX "BasketCustomization_status_idx" ON "BasketCustomization"("status");

-- CreateIndex
CREATE INDEX "BasketCustomization_createdAt_idx" ON "BasketCustomization"("createdAt");

-- CreateIndex
CREATE INDEX "CustomizationItem_customizationId_idx" ON "CustomizationItem"("customizationId");

-- AddForeignKey
ALTER TABLE "AdminSession" ADD CONSTRAINT "AdminSession_adminUserId_fkey" FOREIGN KEY ("adminUserId") REFERENCES "AdminUser"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Product" ADD CONSTRAINT "Product_imageId_fkey" FOREIGN KEY ("imageId") REFERENCES "ProductImage"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BasketItem" ADD CONSTRAINT "BasketItem_basketId_fkey" FOREIGN KEY ("basketId") REFERENCES "Basket"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BasketItem" ADD CONSTRAINT "BasketItem_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SubstitutionRule" ADD CONSTRAINT "SubstitutionRule_basketId_fkey" FOREIGN KEY ("basketId") REFERENCES "Basket"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SubstitutionRule" ADD CONSTRAINT "SubstitutionRule_fromProductId_fkey" FOREIGN KEY ("fromProductId") REFERENCES "Product"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SubstitutionRule" ADD CONSTRAINT "SubstitutionRule_toProductId_fkey" FOREIGN KEY ("toProductId") REFERENCES "Product"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ShareLink" ADD CONSTRAINT "ShareLink_basketId_fkey" FOREIGN KEY ("basketId") REFERENCES "Basket"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ShareLink" ADD CONSTRAINT "ShareLink_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "AdminUser"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BasketCustomization" ADD CONSTRAINT "BasketCustomization_shareLinkId_fkey" FOREIGN KEY ("shareLinkId") REFERENCES "ShareLink"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BasketCustomization" ADD CONSTRAINT "BasketCustomization_basketId_fkey" FOREIGN KEY ("basketId") REFERENCES "Basket"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BasketCustomization" ADD CONSTRAINT "BasketCustomization_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CustomizationItem" ADD CONSTRAINT "CustomizationItem_customizationId_fkey" FOREIGN KEY ("customizationId") REFERENCES "BasketCustomization"("id") ON DELETE CASCADE ON UPDATE CASCADE;
