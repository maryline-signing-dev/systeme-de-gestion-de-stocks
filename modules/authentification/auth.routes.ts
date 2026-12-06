import { Router } from "express";
import authController from "./auth.controller";
import { authenticate } from "./auth.middleware";

const router = Router();

/*
Connexion — crée une session en base
POST /auth/login
 */
router.post("/login", authController.login.bind(authController));

/*
Déconnexion — révoque la session
POST /auth/logout
 */
router.post("/logout", authenticate, authController.logout.bind(authController)
);

/*
Profil de l'utilisateur connecté
GET /auth/me
 */
router.get("/me", authenticate, authController.me.bind(authController)
);

export default router;