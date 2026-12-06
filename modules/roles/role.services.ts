import prisma from "../../config/database";
import { Prisma } from "../../generated/prisma/client";
import { consult } from "../common/consultation/consultation.service";
import type { ConsultationParams } from "../common/consultation/consultation.types";
import { roleConsultationConfig } from "./role.consultation.config";

const SUPERADMIN_ROLE = "Superadministrateur";
const ADMIN_ROLE = "Administrateur";
const normalizeRoleName = (name: string) => name.trim().toLocaleLowerCase("fr");

function isUniqueConstraintError(error: unknown): boolean {
    return error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002";
}

class RoleService {
    async createRole(data: { nomRole: string; descriptionRole?: string }) {
        const nomRole = data.nomRole.trim();
        const special = [SUPERADMIN_ROLE, ADMIN_ROLE].some((name) => normalizeRoleName(name) === normalizeRoleName(nomRole));
        try {
            return await prisma.role.create({ data: { ...data, nomRole, isUnique: special } });
        } catch (error) {
            if (isUniqueConstraintError(error)) throw new Error("ROLE_NAME_ALREADY_EXISTS");
            throw error;
        }
    }

    async getRoleById(idRole: string) {
        return prisma.role.findUnique({
            where: { idRole },
            include: { rolePermissions: { include: { permission: true } } },
        });
    }

    async listRoles(params: ConsultationParams) {
        return consult(prisma.role, params, roleConsultationConfig);
    }

    async updateRole(idRole: string, data: { nomRole?: string; descriptionRole?: string }) {
        const current = await prisma.role.findUnique({ where: { idRole } });
        if (!current) throw new Error("ROLE_NOT_FOUND");
        const isSystemRole = [SUPERADMIN_ROLE, ADMIN_ROLE].some((name) => normalizeRoleName(name) === normalizeRoleName(current.nomRole));
        if (isSystemRole && data.nomRole && normalizeRoleName(data.nomRole) !== normalizeRoleName(current.nomRole)) {
            throw new Error("SYSTEM_ROLE_NAME_IMMUTABLE");
        }
        try {
            return await prisma.role.update({ where: { idRole }, data: { ...data, ...(data.nomRole ? { nomRole: data.nomRole.trim() } : {}) } });
        } catch (error) {
            if (isUniqueConstraintError(error)) throw new Error("ROLE_NAME_ALREADY_EXISTS");
            throw error;
        }
    }

    async disableRole(idRole: string) {
        const existing = await prisma.role.findUnique({ where: { idRole } });
        if (!existing) throw new Error("ROLE_NOT_FOUND");
        if (normalizeRoleName(existing.nomRole) === normalizeRoleName(SUPERADMIN_ROLE)) {
            throw new Error("SUPERADMIN_ROLE_CANNOT_BE_DISABLED");
        }
        const activeUsersCount = await prisma.userRole.count({ where: { roleId: idRole, user: { isActive: true } } });
        const role = await prisma.role.update({ where: { idRole }, data: { isActive: false } });
        return {
            role,
            warning: activeUsersCount > 0 ? `${activeUsersCount} utilisateur(s) actif(s) portent encore ce rôle.` : undefined,
        };
    }

    async enableRole(idRole: string) {
        return prisma.role.update({ where: { idRole }, data: { isActive: true } });
    }

    async associatePermission(idRole: string, permissionId: string) {
        const [role, permission] = await Promise.all([
            prisma.role.findUnique({ where: { idRole }, select: { idRole: true } }),
            prisma.permission.findUnique({ where: { idPerm: permissionId }, select: { idPerm: true } }),
        ]);
        if (!role) throw new Error("ROLE_NOT_FOUND");
        if (!permission) throw new Error("PERMISSION_NOT_FOUND");
        try {
            return await prisma.rolePermission.create({ data: { roleId: idRole, permissionId }, include: { permission: true } });
        } catch (error) {
            if (isUniqueConstraintError(error)) throw new Error("ROLE_PERMISSION_ALREADY_ASSIGNED");
            throw error;
        }
    }

    async dissociatePermission(idRole: string, permissionId: string) {
        const result = await prisma.rolePermission.deleteMany({ where: { roleId: idRole, permissionId } });
        if (result.count === 0) throw new Error("ROLE_PERMISSION_NOT_FOUND");
    }
}

export default new RoleService();
