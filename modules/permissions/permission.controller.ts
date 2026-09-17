import { Request, Response } from "express";
import permissionService from "./permission.services";
import { consultationSchema } from "../common/consultation/consultation.schema";

class PermissionController {

    /**
     * Créer une permission
     */
    async createPermission(req: Request, res: Response): Promise<void> {
        try {
            const { libelle, descriptionPerm } = req.body;

            const permission = await permissionService.createPermission({
                libelle,
                descriptionPerm,
            });

            res.status(201).json(permission);
        } catch (error) {
            console.error(error);

            res.status(500).json({
                message: "Impossible de créer la permission.",
            });
        }
    }

    /**
     * Consulter la liste des permissions (recherche, tri, filtrage,
     * groupage, pagination)
     * GET /permissions
     */
    async listPermissions(req: Request, res: Response): Promise<void> {
        try {
            const parsed = consultationSchema.safeParse(req.query);

            if (!parsed.success) {
                res.status(400).json({
                    message: "Paramètres de consultation invalides.",
                    errors: parsed.error.issues,
                });
                return;
            }

            const result = await permissionService.listPermissions(parsed.data);

            res.status(200).json(result);
        } catch (error) {
            console.error(error);

            res.status(500).json({
                message: "Erreur lors de la consultation des permissions.",
            });
        }
    }

    /**
     * Consulter une permission par son identifiant
     */
    async getPermissionById(req: Request, res: Response): Promise<void> {
        try {
            const { idPerm } = req.params;

            if (typeof idPerm !== "string") {
                res.status(400).json({
                    message: "Identifiant invalide.",
                });
                return;
            }

            const permission = await permissionService.getPermissionById(idPerm);

            if (!permission) {
                res.status(404).json({
                    message: "Permission introuvable.",
                });
                return;
            }

            res.status(200).json(permission);
        } catch (error) {
            console.error(error);

            res.status(500).json({
                message: "Impossible de consulter la permission.",
            });
        }
    }

    /**
     * Modifier une permission
     */
    async updatePermission(req: Request, res: Response): Promise<void> {
        try {
            const { idPerm } = req.params;

            if (typeof idPerm !== "string") {
                res.status(400).json({
                    message: "Identifiant invalide.",
                });
                return;
            }

            const { libelle, descriptionPerm } = req.body;

            const permission = await permissionService.updatePermission(idPerm, {
                libelle,
                descriptionPerm,
            });

            res.status(200).json(permission);
        } catch (error) {
            console.error(error);

            res.status(500).json({
                message: "Erreur lors de la modification de la permission.",
            });
        }
    }
}

export default new PermissionController();
