-- CreateTable
CREATE TABLE `User` (
    `idTechnique` INTEGER NOT NULL AUTO_INCREMENT,
    `idConnexion` VARCHAR(191) NOT NULL,
    `userName` VARCHAR(191) NOT NULL,
    `email` VARCHAR(191) NOT NULL,
    `passwordHash` VARCHAR(191) NOT NULL,
    `isActive` BOOLEAN NOT NULL DEFAULT true,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `User_idConnexion_key`(`idConnexion`),
    UNIQUE INDEX `User_email_key`(`email`),
    PRIMARY KEY (`idTechnique`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
