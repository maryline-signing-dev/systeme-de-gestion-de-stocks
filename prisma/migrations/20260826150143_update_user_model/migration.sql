/*
  Warnings:

  - The primary key for the `user` table will be changed. If it partially fails, the table could be left without primary key constraint.
  - You are about to drop the column `idConnexion` on the `user` table. All the data in the column will be lost.
  - You are about to drop the column `idTechnique` on the `user` table. All the data in the column will be lost.
  - The required column `idUser` was added to the `User` table with a prisma-level default value. This is not possible if the table is not empty. Please add this column as optional, then populate it before making it required.
  - Made the column `passwordHash` on table `user` required. This step will fail if there are existing NULL values in that column.

*/
-- DropIndex
DROP INDEX `User_idConnexion_key` ON `user`;

-- AlterTable
ALTER TABLE `user` DROP PRIMARY KEY,
    DROP COLUMN `idConnexion`,
    DROP COLUMN `idTechnique`,
    ADD COLUMN `idUser` VARCHAR(191) NOT NULL,
    ADD COLUMN `role` VARCHAR(191) NOT NULL DEFAULT 'user',
    MODIFY `passwordHash` VARCHAR(191) NOT NULL,
    ADD PRIMARY KEY (`idUser`);
