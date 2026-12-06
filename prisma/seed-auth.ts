import "dotenv/config";
import bcrypt from "bcrypt";
import prisma from "../config/database";
import { createUserSchema } from "../modules/users/user.schema";

const permissionDefinitions = [
    { libelle: "gérer les utilisateurs", descriptionPerm: "Administrer les comptes utilisateurs." },
    { libelle: "gérer les rôles", descriptionPerm: "Administrer les rôles et leurs permissions." },
    { libelle: "gérer les permissions", descriptionPerm: "Administrer le catalogue des permissions." },
    { libelle: "consulter les produits", descriptionPerm: "Consulter le catalogue et les états des produits." },
    { libelle: "gérer les produits", descriptionPerm: "Créer, modifier et archiver les produits." },
    { libelle: "consulter les flux", descriptionPerm: "Consulter les flux de stock." },
    { libelle: "gérer les flux", descriptionPerm: "Créer et gérer les flux de stock." },
    { libelle: "consulter la disponibilité", descriptionPerm: "Consulter les disponibilités passées, actuelles et projetées." },
    { libelle: "consulter les ruptures", descriptionPerm: "Consulter les ruptures certaines et estimées." },
    { libelle: "analyser la rotation", descriptionPerm: "Analyser la rotation automatique ou sur une période choisie." },
] as const;

async function seedAuth(): Promise<void> {
    const userName = process.env.BOOTSTRAP_SUPERADMIN_NAME?.trim();
    const email = process.env.BOOTSTRAP_SUPERADMIN_EMAIL?.trim();
    const password = process.env.BOOTSTRAP_SUPERADMIN_PASSWORD;

    const parsedUser = createUserSchema.safeParse({ userName, email, password });
    const configuredEmail = parsedUser.success ? parsedUser.data.email : process.env.SPADS_SUPERADMIN_EMAIL?.trim();
    if (!configuredEmail) throw new Error("Définis les identifiants de bootstrap ou SPADS_SUPERADMIN_EMAIL pour initialiser les rôles et permissions.");

    await prisma.$transaction(async (tx) => {
        const superadminRole = await tx.role.upsert({
            where: { nomRole: "Superadministrateur" },
            create: { nomRole: "Superadministrateur", descriptionRole: "Administration des accès", isUnique: true },
            update: { isUnique: true },
        });
        const adminRole = await tx.role.upsert({
            where: { nomRole: "Administrateur" },
            create: { nomRole: "Administrateur", descriptionRole: "Exploitation métier", isUnique: true },
            update: { isUnique: true },
        });
        await tx.role.upsert({
            where: { nomRole: "visiteur" },
            create: { nomRole: "visiteur", descriptionRole: "Rôle de base à permissions limitées" },
            update: {},
        });

        for (const definition of permissionDefinitions) {
            const permission = await tx.permission.upsert({
                where: { libelle: definition.libelle },
                create: definition,
                update: {},
            });
            await tx.rolePermission.upsert({
                where: { roleId_permissionId: { roleId: superadminRole.idRole, permissionId: permission.idPerm } },
                create: { roleId: superadminRole.idRole, permissionId: permission.idPerm },
                update: {},
            });
            if (["consulter les produits", "gérer les produits", "consulter les flux", "gérer les flux", "consulter la disponibilité", "consulter les ruptures", "analyser la rotation"].includes(definition.libelle)) {
                await tx.rolePermission.upsert({
                    where: { roleId_permissionId: { roleId: adminRole.idRole, permissionId: permission.idPerm } },
                    create: { roleId: adminRole.idRole, permissionId: permission.idPerm }, update: {},
                });
            }
        }

        const existingBootstrapUser = await tx.user.findUnique({ where: { email: configuredEmail } });
        const currentSuperadmin = await tx.userRole.findFirst({
            where: { roleId: superadminRole.idRole },
            include: { user: { select: { email: true } } },
        });

        if (currentSuperadmin) {
            if (currentSuperadmin.user.email !== configuredEmail) {
                throw new Error("Un Superadministrateur existe déjà; aucun compte n'a été modifié.");
            }
            return;
        }
        if (existingBootstrapUser) {
            throw new Error("Le compte de bootstrap existe déjà sans rôle Superadministrateur; aucun privilège n'a été ajouté.");
        }

        if (!parsedUser.success) throw new Error("Aucun Superadministrateur n'existe encore; définis BOOTSTRAP_SUPERADMIN_NAME, BOOTSTRAP_SUPERADMIN_EMAIL et BOOTSTRAP_SUPERADMIN_PASSWORD.");
        const passwordHash = await bcrypt.hash(parsedUser.data.password, 12);
        await tx.user.create({
            data: {
                userName: parsedUser.data.userName,
                email: parsedUser.data.email,
                passwordHash,
                userRoles: { create: { roleId: superadminRole.idRole } },
            },
        });
    }, { isolationLevel: "Serializable" });

    process.stdout.write("Rôles et permissions de sécurité initialisés.\n");
}

seedAuth()
    .catch((error: unknown) => {
        const message = error instanceof Error ? error.message : "Échec de l'initialisation des accès.";
        process.stderr.write(`${message}\n`);
        process.exitCode = 1;
    })
    .finally(async () => prisma.$disconnect());
