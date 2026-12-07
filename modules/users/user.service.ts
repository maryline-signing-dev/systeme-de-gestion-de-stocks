import bcrypt from "bcrypt";
import prisma from "../../config/database";
import { Prisma, type User } from "../../generated/prisma/client";
import { consult } from "../common/consultation/consultation.service";
import type { ConsultableDelegate, ConsultationParams, ConsultationResult } from "../common/consultation/consultation.types";
import { userConsultationConfig } from "./user.consultation.config";
import type { CreateUserInput } from "./user.schema";

const DEFAULT_ROLE_NAME = "visiteur";
const UNIQUE_SYSTEM_ROLES = new Set(["superadministrateur", "administrateur"]);
const isUniqueRole = (role: { nomRole: string; isUnique: boolean }) =>
    role.isUnique || UNIQUE_SYSTEM_ROLES.has(role.nomRole.trim().toLocaleLowerCase("fr"));
const SAFE_USER_SELECT = {
    idUser: true,
    userName: true,
    email: true,
    isActive: true,
    createdAt: true,
    updatedAt: true,
} as const;
type SafeUser = Pick<User, keyof typeof SAFE_USER_SELECT>;

const safeUserConsultationDelegate: ConsultableDelegate<SafeUser> = {
    findMany: args => prisma.user.findMany({
        where: args.where as Prisma.UserWhereInput | undefined,
        orderBy: args.orderBy as Prisma.UserOrderByWithRelationInput | Prisma.UserOrderByWithRelationInput[] | undefined,
        skip: args.skip,
        take: args.take,
        select: SAFE_USER_SELECT,
    }),
    count: args => prisma.user.count({ where: args.where as Prisma.UserWhereInput | undefined }),
};

function isUniqueConstraintError(error: unknown): boolean {
    return error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002";
}

class UserService {
    async createUser(data: CreateUserInput) {
        const passwordHash = await bcrypt.hash(data.password, 12);
        try {
            return await prisma.$transaction(async (tx) => {
                const role = data.roleId
                    ? await tx.role.findUnique({ where: { idRole: data.roleId } })
                    : await tx.role.findFirst({ where: { nomRole: DEFAULT_ROLE_NAME } });

                if (!role) throw new Error(data.roleId ? "ROLE_NOT_FOUND" : "DEFAULT_ROLE_NOT_FOUND");
                if (!role.isActive) throw new Error("ROLE_INACTIVE");
                await this.assertUniqueRoleAvailable(tx, role.idRole, isUniqueRole(role));

                const user = await tx.user.create({
                    data: {
                        userName: data.userName,
                        email: data.email,
                        passwordHash,
                        userRoles: { create: { roleId: role.idRole } },
                    },
                    select: SAFE_USER_SELECT,
                });
                return tx.user.findUnique({
                    where: { idUser: user.idUser },
                    select: {
                        ...SAFE_USER_SELECT,
                        userRoles: { include: { role: true } },
                    },
                });
            }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
        } catch (error) {
            if (isUniqueConstraintError(error)) throw new Error("EMAIL_ALREADY_EXISTS");
            throw error;
        }
    }

    private async assertUniqueRoleAvailable(
        tx: Prisma.TransactionClient,
        roleId: string,
        isUnique: boolean,
        userId?: string,
    ): Promise<void> {
        if (!isUnique) return;
        const [holder, conflictingRole] = await Promise.all([
            tx.userRole.findFirst({ where: { roleId, ...(userId ? { userId: { not: userId } } : {}) } }),
            userId
                ? tx.userRole.findFirst({
                    where: { userId, roleId: { not: roleId }, role: { isUnique: true } },
                })
                : Promise.resolve(null),
        ]);
        if (holder || conflictingRole) throw new Error("ROLE_UNIQUE_ALREADY_ASSIGNED");
    }

    async searchUsersByName(userName: string) {
        return prisma.user.findMany({
            where: { userName: { contains: userName.trim() } },
            select: { ...SAFE_USER_SELECT, userRoles: { include: { role: true } } },
        });
    }

    async getUsersById(idUser: string) {
        return prisma.user.findUnique({
            where: { idUser },
            select: { ...SAFE_USER_SELECT, userRoles: { include: { role: true } }, userPermissions: { include: { permission: true } } },
        });
    }

    async listUsers(params: ConsultationParams): Promise<ConsultationResult<SafeUser>> {
        return consult<SafeUser>(safeUserConsultationDelegate, params, userConsultationConfig);
    }

    async updateUser(idUser: string, data: { userName?: string; email?: string }) {
        try {
            return await prisma.user.update({ where: { idUser }, data, select: SAFE_USER_SELECT });
        } catch (error) {
            if (isUniqueConstraintError(error)) throw new Error("EMAIL_ALREADY_EXISTS");
            throw error;
        }
    }

    async disableUser(idUser: string) {
        return prisma.$transaction(async (tx) => {
            const user = await tx.user.update({ where: { idUser }, data: { isActive: false }, select: SAFE_USER_SELECT });
            await tx.session.deleteMany({ where: { userId: idUser } });
            return user;
        });
    }

    async enableUser(idUser: string) {
        return prisma.user.update({ where: { idUser }, data: { isActive: true }, select: SAFE_USER_SELECT });
    }

    async assignRole(idUser: string, roleId: string) {
        try {
            return await prisma.$transaction(async (tx) => {
                const [user, role] = await Promise.all([
                    tx.user.findUnique({ where: { idUser }, select: { idUser: true } }),
                    tx.role.findUnique({ where: { idRole: roleId } }),
                ]);
                if (!user) throw new Error("USER_NOT_FOUND");
                if (!role) throw new Error("ROLE_NOT_FOUND");
                if (!role.isActive) throw new Error("ROLE_INACTIVE");
                if (await tx.userRole.findUnique({ where: { userId_roleId: { userId: idUser, roleId } } })) {
                    throw new Error("ROLE_ALREADY_ASSIGNED");
                }
                await this.assertUniqueRoleAvailable(tx, roleId, isUniqueRole(role), idUser);
                return tx.userRole.create({ data: { userId: idUser, roleId }, include: { role: true } });
            }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
        } catch (error) {
            if (isUniqueConstraintError(error)) throw new Error("ROLE_UNIQUE_ALREADY_ASSIGNED");
            throw error;
        }
    }

    async removeRole(idUser: string, roleId: string) {
        return prisma.$transaction(async (tx) => {
            const userRole = await tx.userRole.findUnique({ where: { userId_roleId: { userId: idUser, roleId } } });
            if (!userRole) throw new Error("USER_ROLE_NOT_FOUND");
            const count = await tx.userRole.count({ where: { userId: idUser } });
            if (count <= 1) throw new Error("USER_MUST_HAVE_ROLE");
            return tx.userRole.delete({ where: { userId_roleId: { userId: idUser, roleId } } });
        });
    }

    async associatePermission(idUser: string, permissionId: string) {
        const [user, permission] = await Promise.all([
            prisma.user.findUnique({ where: { idUser }, select: { idUser: true } }),
            prisma.permission.findUnique({ where: { idPerm: permissionId }, select: { idPerm: true } }),
        ]);
        if (!user) throw new Error("USER_NOT_FOUND");
        if (!permission) throw new Error("PERMISSION_NOT_FOUND");
        try {
            return await prisma.userPermission.create({ data: { userId: idUser, permissionId }, include: { permission: true } });
        } catch (error) {
            if (isUniqueConstraintError(error)) throw new Error("USER_PERMISSION_ALREADY_ASSIGNED");
            throw error;
        }
    }

    async dissociatePermission(idUser: string, permissionId: string) {
        const result = await prisma.userPermission.deleteMany({ where: { userId: idUser, permissionId } });
        if (result.count === 0) throw new Error("USER_PERMISSION_NOT_FOUND");
    }
}

export default new UserService();
