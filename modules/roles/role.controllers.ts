import { Request, Response } from "express";
import roleService from "./role.services";
import { consultationSchema } from "../common/consultation/consultation.schema";

class RoleController {

    /**
     * Créer un rôle
     */
    async createRole(req: Request, res: Response): Promise<void> {
        try {
            const { nomRole, descriptionRole } = req.body;

            const role = await roleService.createRole({
                nomRole,
                descriptionRole,
            });

            res.status(201).json(role);
        } catch (error) {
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
            const parsed = consultationSchema.safeParse(req.query);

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
            const { id } = req.params;

            if (typeof id !== "string") {
                res.status(400).json({
                    message: "Identifiant invalide.",
                });
                return;
            }

            const role = await roleService.getRoleById(id);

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

            const { nomRole, descriptionRole } = req.body;

            const role = await roleService.updateRole(idRole, {
                nomRole,
                descriptionRole,
            });

            res.status(200).json(role);
        } catch (error) {
            console.error(error);

            res.status(500).json({
                message: "Erreur lors de la modification du rôle.",
            });
        }
    }
}

export default new RoleController();
