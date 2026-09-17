import prisma from "./config/database";

async function testDatabaseConnection(): Promise<void> {
    try {
        await prisma.$queryRaw`SELECT 1`;

        console.log("Connexion à MySQL réussie.");
    } catch (error) {
        console.error("Échec de la connexion à MySQL.");
        console.error(error);
    } finally {
        await prisma.$disconnect();
    }
}

testDatabaseConnection();