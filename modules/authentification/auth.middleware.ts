import { Request, Response, NextFunction } from "express";

export type AuthUser = {
    idUser: string;
    userName: string;
    email: string;
    isActive: boolean;
    roles: Array<{
        idRole: string;
        nomRole: string;
        isUnique: boolean;
        isActive: boolean;
    }>;
    permissions: string[];
};

declare global {
    namespace Express {
        interface Request {
            authUser?: AuthUser;
            sessionToken?: string;
        }
    }
}

/**
 * Middleware d'authentification par session en base.
 * Header attendu : Authorization: Bearer <jeton_opaque>
 */
export async function authenticate(
    req: Request,
    res: Response,
    next: NextFunction
): Promise<void> {
    try {
        const header = req.headers.authorization;

        if (!header || !header.startsWith("Bearer ")) {
            res.status(401).json({ message: "Authentification requise." });
            return;
        }

        const token = header.slice(7);
        if (!/^[a-f0-9]{64}$/.test(token)) {
            res.status(401).json({ message: "Session invalide ou expirée." });
            return;
        }
        const { default: authService } = await import("./auth.service");
        const { user } = await authService.resolveSession(token);

        req.authUser = user;
        req.sessionToken = token;
        next();
    } catch (error) {
        if (error instanceof Error) {
            if (error.message === "SESSION_INACTIVE") {
                res.status(401).json({
                    message:
                        "Session expirée pour cause d'inactivité. Veuillez vous reconnecter.",
                });
                return;
            }
            if (error.message === "SESSION_EXPIRED") {
                res.status(401).json({
                    message: "Session expirée. Veuillez vous reconnecter.",
                });
                return;
            }
            if (error.message === "USER_INACTIVE") {
                res.status(403).json({
                    message: "Ce compte est désactivé.",
                });
                return;
            }
            if (error.message === "INVALID_TOKEN") {
                res.status(401).json({ message: "Session invalide ou expirée." });
                return;
            }
        }
        console.error(error);
        res.status(500).json({ message: "Erreur lors de la validation de la session." });
    }
}

/**
 * Vérifie que l'utilisateur possède toutes les permissions requises.
 * Permissions effectives = RBAC (rôles) + ABAC (directes).
 */
export function requirePermission(...required: string[]) {
    return (req: Request, res: Response, next: NextFunction): void => {
        if (!req.authUser) {
            res.status(401).json({ message: "Authentification requise." });
            return;
        }

        const hasAll = required.every((perm) =>
            req.authUser!.permissions.includes(perm)
        );

        if (!hasAll) {
            res.status(403).json({
                message: "Accès refusé : permission insuffisante.",
            });
            return;
        }

        next();
    };
}

/** Restriction aux rôles système chargés depuis la base à chaque requête. */
export function requireRole(...requiredRoles: string[]) {
    return (req: Request, res: Response, next: NextFunction): void => {
        if (!req.authUser) {
            res.status(401).json({ message: "Authentification requise." });
            return;
        }
        const hasRole = req.authUser.roles.some(
            (role) => role.isActive && requiredRoles.some(
                (required) => required.toLocaleLowerCase("fr") === role.nomRole.toLocaleLowerCase("fr")
            )
        );
        if (!hasRole) {
            res.status(403).json({ message: "Accès réservé au Superadministrateur." });
            return;
        }
        next();
    };
}
