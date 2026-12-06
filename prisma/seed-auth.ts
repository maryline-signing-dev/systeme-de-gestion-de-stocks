import "dotenv/config";
import bcrypt from "bcrypt";
import prisma from "../config/database";
import { createUserSchema } from "../modules/users/user.schema";

const permissionDefinitions = [
    { libelle: "gérer les utilisateurs", descriptionPerm: "Administrer les comptes utilisateurs." },
    { libelle: "gérer les rôles", descriptionPerm: "Administrer les rôles et leurs permissions." },
    { libelle: "gérer les permissions", descriptionPerm: "Administrer le catalogue des permissions." },
] as const;

async function seedAuth(): Promise<void> {
    const userName = process.env.BOOTSTRAP_SUPERADMIN_NAME?.trim();
    const email = process.env.BOOTSTRAP_SUPERADMIN_EMAIL?.trim();
    const password = process.env.BOOTSTRAP_SUPERADMIN_PASSWORD;

    const parsedUser = createUserSchema.safeParse({ userName, email, password });
    if (!parsedUser.success) {
        throw new Error("Définis BOOTSTRAP_SUPERADMIN_NAME, BOOTSTRAP_SUPERADMIN_EMAIL et un mot de passe conforme à la politique de sécurité.");
    }

    await prisma.$transaction(async (tx) => {
        const superadminRole = await tx.role.upsert({
            where: { nomRole: "Superadministrateur" },
            create: { nomRole: "Superadministrateur", descriptionRole: "Administration des accès", isUnique: true },
            update: { isUnique: true },
        });
        await tx.role.upsert({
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
        }

        const existingBootstrapUser = await tx.user.findUnique({ where: { email: parsedUser.data.email } });
        const currentSuperadmin = await tx.userRole.findFirst({
            where: { roleId: superadminRole.idRole },
            include: { user: { select: { email: true } } },
        });

        if (currentSuperadmin) {
            if (currentSuperadmin.user.email !== parsedUser.data.email) {
                throw new Error("Un Superadministrateur existe déjà; aucun compte n'a été modifié.");
            }
            return;
        }
        if (existingBootstrapUser) {
            throw new Error("Le compte de bootstrap existe déjà sans rôle Superadministrateur; aucun privilège n'a été ajouté.");
        }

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
