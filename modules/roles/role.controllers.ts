import { Request, Response } from "express";
import roleService from "./role.services";
import { consultationSchema, normalizeConsultationQuery } from "../common/consultation/consultation.schema";
import { createRoleSchema, rolePermissionSchema, updateRoleSchema } from "./role.schema";

class RoleController {

    /**
     * Créer un rôle
     */
    async createRole(req: Request, res: Response): Promise<void> {
        try {
            const parsed = createRoleSchema.safeParse(req.body);
            if (!parsed.success) {
                res.status(400).json({ message: "Données invalides.", errors: parsed.error.issues }); return;
            }

            const role = await roleService.createRole(parsed.data);

            res.status(201).json(role);
        } catch (error) {
            if (error instanceof Error && error.message === "ROLE_NAME_ALREADY_EXISTS") {
                res.status(409).json({ message: "Ce nom de rôle est déjà utilisé." }); return;
            }
            console.error(error);

            res.status(500).json({
                message: "Impossible de créer le rôle.",
            });
        }
    }

    /**
     * Consulter la liste des rôles (recherche, tri, filtrage,
     * groupage, pagination)
     * GET /roles
     */
    async listRoles(req: Request, res: Response): Promise<void> {
        try {
            const parsed = consultationSchema.safeParse(normalizeConsultationQuery(req.query));

            if (!parsed.success) {
                res.status(400).json({
                    message: "Paramètres de consultation invalides.",
                    errors: parsed.error.flatten(),
                });
                return;
            }

            const result = await roleService.listRoles(parsed.data);

            res.status(200).json(result);
        } catch (error) {
            console.error(error);

            res.status(500).json({
                message: "Erreur lors de la consultation des rôles.",
            });
        }
    }

    /**
     * Consulter un rôle par son identifiant
     */
    async getRoleById(req: Request, res: Response): Promise<void> {
        try {
            const { idRole } = req.params;

            if (typeof idRole !== "string") {
                res.status(400).json({
                    message: "Identifiant invalide.",
                });
                return;
            }

            const role = await roleService.getRoleById(idRole);

            if (!role) {
                res.status(404).json({
                    message: "Rôle introuvable.",
                });
                return;
            }

            res.status(200).json(role);
        } catch (error) {
            console.error(error);

            res.status(500).json({
                message: "Impossible de consulter le rôle.",
            });
        }
    }

    /**
     * Modifier un rôle
     */
    async updateRole(req: Request, res: Response): Promise<void> {
        try {
            const { idRole } = req.params;

            if (typeof idRole !== "string") {
                res.status(400).json({
                    message: "Identifiant invalide.",
                });
                return;
            }

            const parsed = updateRoleSchema.safeParse(req.body);
            if (!parsed.success) {
                res.status(400).json({ message: "Données invalides.", errors: parsed.error.issues }); return;
            }

            const role = await roleService.updateRole(idRole, parsed.data);

            res.status(200).json(role);
        } catch (error) {
            if (error instanceof Error) {
                if (error.message === "ROLE_NOT_FOUND") { res.status(404).json({ message: "Rôle introuvable." }); return; }
                if (error.message === "ROLE_NAME_ALREADY_EXISTS") { res.status(409).json({ message: "Ce nom de rôle est déjà utilisé." }); return; }
                if (error.message === "SYSTEM_ROLE_NAME_IMMUTABLE") { res.status(409).json({ message: "Le nom d'un rôle système ne peut pas être modifié." }); return; }
            }
            console.error(error);

            res.status(500).json({
                message: "Erreur lors de la modification du rôle.",
            });
        }
    }

    /**
     * Désactiver un rôle
     */
    async disableRole(req: Request, res: Response): Promise<void> {
        try {
            const { idRole } = req.params;

            if (typeof idRole !== "string") {
                res.status(400).json({
                    message: "Identifiant invalide.",
                });
                return;
            }

            const result = await roleService.disableRole(idRole);

            res.status(200).json({
                message: "Rôle désactivé avec succès.",
                role: result.role,
                ...(result.warning && { warning: result.warning }),
            });
        } catch (error) {
            if (error instanceof Error) {
                if (error.message === "ROLE_NOT_FOUND") { res.status(404).json({ message: "Rôle introuvable." }); return; }
                if (error.message === "SUPERADMIN_ROLE_CANNOT_BE_DISABLED") { res.status(409).json({ message: "Le rôle Superadministrateur ne peut pas être désactivé." }); return; }
            }
            console.error(error);

            res.status(500).json({
                message: "Erreur lors de la désactivation du rôle.",
            });
        }
    }

    /**
     * Réactiver un rôle
     */
    async enableRole(req: Request, res: Response): Promise<void> {
        try {
            const { idRole } = req.params;

            if (typeof idRole !== "string") {
                res.status(400).json({
                    message: "Identifiant invalide.",
                });
                return;
            }

            const role = await roleService.enableRole(idRole);

            res.status(200).json({
                message: "Rôle réactivé avec succès.",
                role,
            });
        } catch (error) {
            console.error(error);

            res.status(500).json({
                message: "Erreur lors de la réactivation du rôle.",
            });
        }
    }

    async associatePermission(req: Request, res: Response): Promise<void> {
        const { idRole } = req.params;
        const parsed = rolePermissionSchema.safeParse(req.body);
        if (typeof idRole !== "string" || !parsed.success) {
            res.status(400).json({ message: "Identifiant ou données invalides.", ...(parsed.success ? {} : { errors: parsed.error.issues }) }); return;
        }
        try {
            const association = await roleService.associatePermission(idRole, parsed.data.permissionId);
            res.status(201).json(association);
        } catch (error) {
            if (error instanceof Error) {
                const responses: Record<string, [number, string]> = {
                    ROLE_NOT_FOUND: [404, "Rôle introuvable."],
                    PERMISSION_NOT_FOUND: [404, "Permission introuvable."],
                    ROLE_PERMISSION_ALREADY_ASSIGNED: [409, "Cette permission est déjà associée au rôle."],
                };
                const response = responses[error.message];
                if (response) { res.status(response[0]).json({ message: response[1] }); return; }
            }
            console.error(error);
            res.status(500).json({ message: "Impossible d'associer la permission au rôle." });
        }
    }

    async dissociatePermission(req: Request, res: Response): Promise<void> {
        const { idRole, permissionId } = req.params;
        if (typeof idRole !== "string" || typeof permissionId !== "string") { res.status(400).json({ message: "Identifiants invalides." }); return; }
        try {
            await roleService.dissociatePermission(idRole, permissionId);
            res.status(200).json({ message: "Permission dissociée du rôle." });
        } catch (error) {
            if (error instanceof Error && error.message === "ROLE_PERMISSION_NOT_FOUND") { res.status(404).json({ message: "Cette permission n'est pas associée au rôle." }); return; }
            console.error(error);
            res.status(500).json({ message: "Impossible de dissocier la permission." });
        }
    }
}

export default new RoleController();
