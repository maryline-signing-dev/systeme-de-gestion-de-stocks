import { Request, Response } from "express";
import userService from "./user.service";
import { consultationSchema, normalizeConsultationQuery } from "../common/consultation/consultation.schema";
import { createUserSchema, permissionAssignmentSchema, roleAssignmentSchema, updateUserSchema } from "./user.schema";

class UserController {

    /*
    Créer un utilisateur
    */
    async createUser(req: Request, res: Response): Promise<void> {
        try {
            const parsed = createUserSchema.safeParse(req.body);

            if (!parsed.success) {
                res.status(400).json({
                    message: "Données invalides.",
                    errors: parsed.error.issues
                });
                return;
            }

            const user = await userService.createUser(parsed.data);

            res.status(201).json(user);
        } catch (error) {
            console.error(error);

            if (error instanceof Error) {
                if (error.message === "ROLE_NOT_FOUND") {
                    res.status(404).json({
                        message: "Rôle introuvable."
                    });
                    return;
                }

                if (error.message === "ROLE_INACTIVE") {
                    res.status(400).json({
                        message: "Impossible d'attribuer un rôle désactivé."
                    });
                    return;
                }
                if (error.message === "DEFAULT_ROLE_NOT_FOUND") {
                    res.status(409).json({ message: "Le rôle par défaut 'visiteur' doit être configuré avant de créer des utilisateurs." });
                    return;
                }
                if (error.message === "ROLE_UNIQUE_ALREADY_ASSIGNED") {
                    res.status(409).json({ message: "Ce rôle unique est déjà attribué ou incompatible avec un autre rôle unique." });
                    return;
                }
                if (error.message === "EMAIL_ALREADY_EXISTS") {
                    res.status(409).json({ message: "Cette adresse email est déjà utilisée." });
                    return;
                }
            }

            res.status(500).json({
                message: "Impossible de créer l'utilisateur."
            });
        }
    }

    /*
    Consultation transversale de la liste des utilisateurs
    */
    async listUsers(req: Request, res: Response): Promise<void> {
        try {
            const parsed = consultationSchema.safeParse(normalizeConsultationQuery(req.query));

            if (!parsed.success) {
                res.status(400).json({
                    message: "Paramètres de consultation invalides.",
                    errors: parsed.error.issues
                });
                return;
            }

            const result = await userService.listUsers(parsed.data);

            res.status(200).json(result);
        } catch (error) {
            console.error(error);

            res.status(500).json({
                message: "Impossible de consulter la liste des utilisateurs."
            });
        }
    }

    /*
    Rechercher des utilisateurs par leur nom
    */
    async searchUsersByName(req: Request, res: Response): Promise<void> {
        try {
            const { name } = req.query;

            if (typeof name !== "string" || name.trim() === "") {
                res.status(400).json({
                    message: "Le paramètre 'name' est obligatoire."
                });
                return;
            }

            const users = await userService.searchUsersByName(name);

            res.status(200).json(users);
        } catch (error) {
            console.error(error);

            res.status(500).json({
                message: "Erreur lors de la recherche des utilisateurs."
            });
        }
    }

    /*
    Rechercher un utilisateur par son identifiant
    */
    async getUsersById(req: Request, res: Response): Promise<void> {
        try {
            const { idUser } = req.params;

            if (typeof idUser !== "string") {
                res.status(400).json({
                    message: "Identifiant de connexion invalide."
                });
                return;
            }

            const user = await userService.getUsersById(idUser);

            if (!user) {
                res.status(404).json({
                    message: "Utilisateur introuvable."
                });
                return;
            }

            res.status(200).json(user);
        } catch (error) {
            console.error(error);

            res.status(500).json({
                message: "Impossible de consulter l'utilisateur."
            });
        }
    }

    /*
    Modifier un utilisateur
    */
    async updateUser(req: Request, res: Response): Promise<void> {
        try {
            const { idUser } = req.params;

            if (typeof idUser !== "string") {
                res.status(400).json({
                    message: "Identifiant de connexion invalide."
                });
                return;
            }

            const parsed = updateUserSchema.safeParse(req.body);
            if (!parsed.success) {
                res.status(400).json({ message: "Données invalides.", errors: parsed.error.issues });
                return;
            }

            const user = await userService.updateUser(idUser, parsed.data);

            res.status(200).json(user);
        } catch (error) {
            console.error(error);

            if (error instanceof Error && error.message === "EMAIL_ALREADY_EXISTS") {
                res.status(409).json({ message: "Cette adresse email est déjà utilisée." });
                return;
            }

            res.status(500).json({
                message: "Erreur lors de la modification de l'utilisateur."
            });
        }
    }

    /*
    Désactiver un utilisateur
    */
    async disableUser(req: Request, res: Response): Promise<void> {
        try {
            const { idUser } = req.params;

            if (typeof idUser !== "string") {
                res.status(400).json({
                    message: "Identifiant de connexion invalide."
                });
                return;
            }

            const user = await userService.disableUser(idUser);

            res.status(200).json({
                message: "Utilisateur désactivé avec succès.",
                user
            });
        } catch (error) {
            console.error(error);

            res.status(500).json({
                message: "Erreur lors de la désactivation de l'utilisateur."
            });
        }
    }

    /*
    Réactiver un utilisateur
    */
    async enableUser(req: Request, res: Response): Promise<void> {
        try {
            const { idUser } = req.params;

            if (typeof idUser !== "string") {
                res.status(400).json({
                    message: "Identifiant de connexion invalide."
                });
                return;
            }

            const user = await userService.enableUser(idUser);

            res.status(200).json({
                message: "Utilisateur réactivé avec succès.",
                user
            });
        } catch (error) {
            console.error(error);

            res.status(500).json({
                message: "Erreur lors de la réactivation de l'utilisateur."
            });
        }
    }

    async assignRole(req: Request, res: Response): Promise<void> {
        const { idUser } = req.params;
        const parsed = roleAssignmentSchema.safeParse(req.body);
        if (typeof idUser !== "string" || !parsed.success) {
            res.status(400).json({ message: "Identifiant ou données invalides.", ...(parsed.success ? {} : { errors: parsed.error.issues }) });
            return;
        }
        try {
            const assignment = await userService.assignRole(idUser, parsed.data.roleId);
            res.status(201).json(assignment);
        } catch (error) {
            if (error instanceof Error) {
                const responses: Record<string, [number, string]> = {
                    USER_NOT_FOUND: [404, "Utilisateur introuvable."],
                    ROLE_NOT_FOUND: [404, "Rôle introuvable."],
                    ROLE_INACTIVE: [409, "Un rôle désactivé ne peut pas être attribué."],
                    ROLE_ALREADY_ASSIGNED: [409, "Ce rôle est déjà attribué."],
                    ROLE_UNIQUE_ALREADY_ASSIGNED: [409, "Ce rôle unique est déjà attribué ou incompatible avec un autre rôle unique."],
                };
                const response = responses[error.message];
                if (response) { res.status(response[0]).json({ message: response[1] }); return; }
            }
            console.error(error);
            res.status(500).json({ message: "Impossible d'attribuer le rôle." });
        }
    }

    async removeRole(req: Request, res: Response): Promise<void> {
        const { idUser, roleId } = req.params;
        if (typeof idUser !== "string" || typeof roleId !== "string") {
            res.status(400).json({ message: "Identifiants invalides." });
            return;
        }
        try {
            await userService.removeRole(idUser, roleId);
            res.status(200).json({ message: "Rôle retiré de l'utilisateur." });
        } catch (error) {
            if (error instanceof Error && error.message === "USER_ROLE_NOT_FOUND") {
                res.status(404).json({ message: "Cette attribution de rôle est introuvable." }); return;
            }
            if (error instanceof Error && error.message === "USER_MUST_HAVE_ROLE") {
                res.status(409).json({ message: "Un utilisateur doit conserver au moins un rôle." }); return;
            }
            console.error(error);
            res.status(500).json({ message: "Impossible de retirer le rôle." });
        }
    }

    async associatePermission(req: Request, res: Response): Promise<void> {
        const { idUser } = req.params;
        const parsed = permissionAssignmentSchema.safeParse(req.body);
        if (typeof idUser !== "string" || !parsed.success) {
            res.status(400).json({ message: "Identifiant ou données invalides.", ...(parsed.success ? {} : { errors: parsed.error.issues }) });
            return;
        }
        try {
            const association = await userService.associatePermission(idUser, parsed.data.permissionId);
            res.status(201).json(association);
        } catch (error) {
            if (error instanceof Error) {
                const responses: Record<string, [number, string]> = {
                    USER_NOT_FOUND: [404, "Utilisateur introuvable."],
                    PERMISSION_NOT_FOUND: [404, "Permission introuvable."],
                    USER_PERMISSION_ALREADY_ASSIGNED: [409, "Cette permission directe est déjà attribuée."],
                };
                const response = responses[error.message];
                if (response) { res.status(response[0]).json({ message: response[1] }); return; }
            }
            console.error(error);
            res.status(500).json({ message: "Impossible d'associer la permission à l'utilisateur." });
        }
    }

    async dissociatePermission(req: Request, res: Response): Promise<void> {
        const { idUser, permissionId } = req.params;
        if (typeof idUser !== "string" || typeof permissionId !== "string") {
            res.status(400).json({ message: "Identifiants invalides." }); return;
        }
        try {
            await userService.dissociatePermission(idUser, permissionId);
            res.status(200).json({ message: "Permission directe retirée de l'utilisateur." });
        } catch (error) {
            if (error instanceof Error && error.message === "USER_PERMISSION_NOT_FOUND") {
                res.status(404).json({ message: "Cette permission directe n'est pas attribuée à l'utilisateur." }); return;
            }
            console.error(error);
            res.status(500).json({ message: "Impossible de retirer la permission directe." });
        }
    }
}

export default new UserController();
