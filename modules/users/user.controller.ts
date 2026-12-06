import { Request, Response } from "express";
import userService from "./user.service";
import { consultationSchema } from "../common/consultation/consultation.schema";
import { createUserSchema } from "./user.schema";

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
            const parsed = consultationSchema.safeParse(req.query);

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

            const { userName, email } = req.body;

            const user = await userService.updateUser(idUser, {
                userName,
                email
            });

            res.status(200).json(user);
        } catch (error) {
            console.error(error);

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
}

export default new UserController();