import prisma from "../../config/database";
import { consult } from "../common/consultation/consultation.service";
import { ConsultationParams } from "../common/consultation/consultation.types";
import { userConsultationConfig } from "./user.consultation.config";
import type { CreateUserInput } from "./user.schema";
import bcrypt from "bcrypt";

/** Nom du rôle attribué par défaut lors d'une création sans roleId. */
const DEFAULT_ROLE_NAME = "visiteur";

class UserService {

    /*
    Créer un utilisateur.
    - Si roleId est fourni : attribution de ce rôle (création administrative).
    - Sinon : recherche du rôle "visiteur" et attribution s'il existe et est actif.
     */
    async createUser(data: CreateUserInput) {
        const passwordHash = await bcrypt.hash(
            data.password,
            12
        );

        const user = await prisma.user.create({
            data: {
                userName: data.userName,
                email: data.email,
                passwordHash,
            },

            select: {
                idUser: true,
                userName: true,
                email: true,
                isActive: true,
                createdAt: true,
                updatedAt: true
            }
        });

        let roleIdToAssign = data.roleId;

        if (!roleIdToAssign) {
            const defaultRole = await prisma.role.findFirst({
                where: {
                    nomRole: DEFAULT_ROLE_NAME,
                    isActive: true,
                },
            });
            if (defaultRole) {
                roleIdToAssign = defaultRole.idRole;
            }
        }

        if (roleIdToAssign) {
            await this.assignRole(user.idUser, roleIdToAssign);
        }

        return await this.getUsersById(user.idUser);
    }

    /*
    Rechercher des utilisateurs par leur nom
     */
    async searchUsersByName(userName: string) {
        return await prisma.user.findMany({
            where: {
                userName: {
                    contains: userName,
                },
            },
            select: {
                idUser: true,
                userName: true,
                email: true,
                isActive: true,
                createdAt: true,
                updatedAt: true
            }
        });
    }

    /*
    Rechercher un utilisateur par son identifiant, avec ses rôles
    */
    async getUsersById(idUser: string) {
        return await prisma.user.findUnique({
            where: {
                idUser
            },
            select: {
                idUser: true,
                userName: true,
                email: true,
                isActive: true,
                createdAt: true,
                updatedAt: true,
                userRoles: {
                    include: {
                        role: true,
                    },
                },
            }
        });
    }

    /*
     Consultation transversale des utilisateurs
    */
    async listUsers(params: ConsultationParams) {
        return await consult(prisma.user,
            params,
            userConsultationConfig);
   }

    /*
    Modifier les informations d'un utilisateur
     */
    async updateUser(
        idUser: string,
        data: {
            userName?: string;
            email?: string;
        }
    ) {
        return await prisma.user.update({
            where: {
                idUser,
            },
            data,

            select: {
                idUser: true,
                userName: true,
                email: true,
                isActive: true,
                createdAt: true,
                updatedAt: true
            }
        });
    }

    /*
    Désactiver un utilisateur
     */
    async disableUser(idUser: string) {
        return await prisma.user.update({
            where: {
                idUser,
            },
            data: {
                isActive: false,
            },
            select: {
                idUser: true,
                userName: true,
                email: true,
                isActive: true,
                createdAt: true,
                updatedAt: true
            }
        });
    }

    /*
    Réactiver un utilisateur
     */
    async enableUser(idUser: string) {
        return await prisma.user.update({
            where: {
                idUser,
            },
            data: {
                isActive: true,
            },
            select: {
                idUser: true,
                userName: true,
                email: true,
                isActive: true,
                createdAt: true,
                updatedAt: true
            }
        });
    }

    /**
     * Attribuer un rôle à un utilisateur.
     * Utilisé à la création et disponible pour une attribution ultérieure.
     */
    async assignRole(idUser: string, roleId: string) {
        const user = await prisma.user.findUnique({ where: { idUser } });
        if (!user) {
            throw new Error("USER_NOT_FOUND");
        }

        const role = await prisma.role.findUnique({ where: { idRole: roleId } });
        if (!role) {
            throw new Error("ROLE_NOT_FOUND");
        }

        if (!role.isActive) {
            throw new Error("ROLE_INACTIVE");
        }

        return await prisma.userRole.create({
            data: {
                userId: idUser,
                roleId,
            },
            include: {
                role: true,
                user: {
                    select: {
                        idUser: true,
                        userName: true,
                        email: true,
                        isActive: true,
                    },
                },
            },
        });
    }
}

export default new UserService();