import { Request, Response } from "express";
import authService from "./auth.service";
import { loginSchema } from "./auth.schema";

class AuthController {

    /**
     * Connexion — crée une session en base et retourne le jeton opaque.
     * POST /auth/login
     */
    async login(req: Request, res: Response): Promise<void> {
        try {
            const parsed = loginSchema.safeParse(req.body);
            if (!parsed.success) {
                res.status(400).json({
                    message: "Données invalides.",
                    errors: parsed.error.issues,
                });
                return;
            }
            const result = await authService.login(parsed.data);
            res.status(200).json({
                message: "Connexion réussie.",
                ...result,
            });
        } catch (error) {
            if (error instanceof Error) {
                if (error.message === "INVALID_CREDENTIALS") {
                    res.status(401).json({
                        message: "Email ou mot de passe incorrect.",
                    });
                    return;
                }
                if (error.message === "USER_INACTIVE") {
                    res.status(403).json({
                        message: "Ce compte est désactivé.",
                    });
                    return;
                }
            }
            console.error(error);
            res.status(500).json({ message: "Erreur lors de la connexion." });
        }
    }

    /**
     * Déconnexion — révocation immédiate de la session.
     * POST /auth/logout
     */
    async logout(req: Request, res: Response): Promise<void> {
        try {
            const token =
                req.sessionToken ||
                (req.headers.authorization?.startsWith("Bearer ")
                    ? req.headers.authorization.slice(7)
                    : undefined);

            if (token) {
                await authService.logout(token);
            }

            res.status(200).json({ message: "Déconnexion réussie." });
        } catch (error) {
            console.error(error);
            res.status(500).json({ message: "Erreur lors de la déconnexion." });
        }
    }

    /**
     * Profil de l'utilisateur authentifié
     * GET /auth/me
     */
    async me(req: Request, res: Response): Promise<void> {
        if (!req.authUser) {
            res.status(401).json({ message: "Authentification requise." });
            return;
        }
        res.status(200).json({ user: req.authUser });
    }
}

export default new AuthController();
