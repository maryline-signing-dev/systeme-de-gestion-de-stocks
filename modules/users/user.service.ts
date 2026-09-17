import prisma from "../../config/database";
import { consult } from "../common/consultation/consultation.service";
import { ConsultationParams } from "../common/consultation/consultation.types";
import { userConsultationConfig } from "./user.consultation.config";
import type { CreateUserInput } from "./user.schema";
import bcrypt from "bcrypt";
 
class UserService {

    /*
    Créer un utilisateur
     */
    async createUser(data: CreateUserInput) {

        const passwordHash = await bcrypt.hash(
            data.password,
            12
        ); 

        return await prisma.user.create({
            data: {
                userName: data.userName,
                email: data.email,
                passwordHash,
                // Les autres valeurs  sont gérées par Prisma selon les valeurs par défaut du schema.prisma :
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
    Rechercher des utilisateurs par leur identifant
    */
    async getUsersById(idUser: string) {
        return await prisma.user.findMany({
            where: {
                idUser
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
}

export default new UserService();