import prisma from "../config/database";

const products = [
  ["Riz parfumé", "sac 50 kg", 25, 15000], ["Huile végétale raffinée", "bidon 5 L", 40, 6500],
  ["Sucre en poudre", "sac 50 kg", 18, 30000], ["Farine de blé", "sac 50 kg", 20, 24000],
  ["Savon de ménage", "carton de 48 pièces", 30, 12000], ["Eau minérale", "casier de 12 bouteilles", 50, 3500],
  ["Sardines en conserve", "carton de 50 boîtes", 15, 22500], ["Cubes de bouillon", "carton de 100 sachets", 22, 4500],
  ["Tomate concentrée", "carton de 24 boîtes", 16, 11000], ["Lait en poudre", "carton de 12 boîtes", 12, 18000],
] as const;

async function seedProducts(): Promise<void> {
  await prisma.$transaction(async tx => {
    for (const [designation, unit, referenceQuantity, price] of products) {
      const existing = await tx.product.findFirst({ where: { designation } });
      if (!existing) await tx.product.create({ data: { designation, unit, referenceQuantity, referenceDate: new Date(), price } });
    }
  }, { isolationLevel: "Serializable" });
  process.stdout.write("Les 10 produits de démonstration (contexte camerounais) sont initialisés sans modifier les produits existants.\n");
}
seedProducts().catch((error: unknown) => { process.stderr.write(`${error instanceof Error ? error.message : "Échec de l'initialisation des produits."}\n`); process.exitCode = 1; }).finally(async () => prisma.$disconnect());
