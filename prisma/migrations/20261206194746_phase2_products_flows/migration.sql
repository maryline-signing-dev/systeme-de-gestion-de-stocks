-- CreateTable
CREATE TABLE `Product` (
    `idProduct` VARCHAR(191) NOT NULL,
    `designation` VARCHAR(191) NOT NULL,
    `description` TEXT NULL,
    `unit` VARCHAR(191) NOT NULL,
    `referenceQuantity` DECIMAL(12, 3) NOT NULL,
    `referenceDate` DATETIME(3) NOT NULL,
    `price` DECIMAL(14, 2) NULL,
    `status` ENUM('ACTIVE', 'INACTIVE', 'ARCHIVED') NOT NULL DEFAULT 'ACTIVE',
    `allowIncoming` BOOLEAN NOT NULL DEFAULT true,
    `allowOutgoing` BOOLEAN NOT NULL DEFAULT true,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `Product_designation_idx`(`designation`),
    INDEX `Product_status_idx`(`status`),
    PRIMARY KEY (`idProduct`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `StockFlow` (
    `idFlow` VARCHAR(191) NOT NULL,
    `productId` VARCHAR(191) NOT NULL,
    `type` ENUM('INCOMING', 'OUTGOING') NOT NULL,
    `quantity` DECIMAL(12, 3) NOT NULL,
    `movementAt` DATETIME(3) NOT NULL,
    `status` ENUM('PLANNED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED') NOT NULL DEFAULT 'PLANNED',
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `StockFlow_productId_movementAt_idx`(`productId`, `movementAt`),
    INDEX `StockFlow_status_movementAt_idx`(`status`, `movementAt`),
    PRIMARY KEY (`idFlow`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `StockFlow` ADD CONSTRAINT `StockFlow_productId_fkey` FOREIGN KEY (`productId`) REFERENCES `Product`(`idProduct`) ON DELETE RESTRICT ON UPDATE CASCADE;
