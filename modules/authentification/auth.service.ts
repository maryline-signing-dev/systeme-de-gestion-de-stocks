import prisma from "../../config/database";
import bcrypt from "bcrypt";
import crypto from "crypto";
import type { LoginInput } from "./auth.schema";
import { buildEffectivePermissions } from "./auth.permissions";

/**
 * Délai d'inactivité max (ms). Au-delà, la session est invalidée.
 * Défaut : 30 minutes.
 */
function readDuration(name: string, fallback: number): number {
    const value = process.env[name];
    if (value === undefined || value.trim() === "") return fallback;

    const duration = Number(value);
    if (!Number.isSafeInteger(duration) || duration <= 0) {
        throw new Error(`${name} doit être un entier positif exprimé en millisecondes.`);
    }
    return duration;
}

const SESSION_INACTIVITY_MS = readDuration(
    "SESSION_INACTIVITY_MS",
    30 * 60 * 1000
);

/**
 * Durée de vie absolue maximale d'une session (ms).
 * Défaut : 8 heures (filet de sécurité même avec activité continue).
 */
const SESSION_MAX_AGE_MS = readDuration(
    "SESSION_MAX_AGE_MS",
    8 * 60 * 60 * 1000
);

class AuthService {

    /**
     * Génère un jeton opaque cryptographiquement sûr.
     */
    private generateToken(): string {
        return crypto.randomBytes(32).toString("hex");
    }

    private mapUserAuth(user: {
        idUser: string;
        userName: string;
        email: string;
        isActive: boolean;
        userRoles: Array<{
            role: {
                idRole: string;
                nomRole: string;
                isUnique: boolean;
                isActive: boolean;
                rolePermissions: Array<{ permission: { libelle: string } }>;
            };
        }>;
        userPermissions: Array<{ permission: { libelle: string } }>;
    }) {
        const roles = user.userRoles.map((ur) => ({
            idRole: ur.role.idRole,
            nomRole: ur.role.nomRole,
            isUnique: ur.role.isUnique,
            isActive: ur.role.isActive,
        }));

        const permissionsFromRoles = user.userRoles
            .filter((ur) => ur.role.isActive)
            .flatMap((ur) =>
                ur.role.rolePermissions.map((rp) => rp.permission.libelle)
        );
        const permissionsDirect = user.userPermissions.map(
            (up) => up.permission.libelle
        );

        return {
            idUser: user.idUser,
            userName: user.userName,
            email: user.email,
            isActive: user.isActive,
            roles,
            permissions: buildEffectivePermissions(
                permissionsFromRoles,
                permissionsDirect
            ),
        };
    }

    private userInclude() {
        return {
            userRoles: {
                include: {
                    role: {
                        include: {
                            rolePermissions: {
                                include: { permission: true },
                            },
                        },
                    },
                },
            },
            userPermissions: {
                include: { permission: true },
            },
        } as const;
    }

    /**
     * Authentifier et créer une session en base.
     */
    async login(data: LoginInput) {
        const user = await prisma.user.findUnique({
            where: { email: data.email },
            include: this.userInclude(),
        });

        if (!user) throw new Error("INVALID_CREDENTIALS");
        if (!user.isActive) throw new Error("USER_INACTIVE");

        const passwordOk = await bcrypt.compare(
            data.password,
            user.passwordHash
        );
        if (!passwordOk) throw new Error("INVALID_CREDENTIALS");

        const token = this.generateToken();
        const now = new Date();
        const expiresAt = new Date(now.getTime() + SESSION_MAX_AGE_MS);

        await prisma.session.create({
            data: {
                token,
                userId: user.idUser,
                lastActivityAt: now,
                expiresAt,
            },
        });

        return {
            token,
            expiresAt,
            inactivityMs: SESSION_INACTIVITY_MS,
            maxAgeMs: SESSION_MAX_AGE_MS,
            user: this.mapUserAuth(user),
        };
    }

    /**
     * Valide le jeton, contrôle expiration absolue et inactivité,
     * met à jour lastActivityAt, retourne l'utilisateur authentifié.
     */
    async resolveSession(token: string) {
        const session = await prisma.session.findUnique({
            where: { token },
            include: {
                user: {
                    include: this.userInclude(),
                },
            },
        });

        if (!session) {
            throw new Error("INVALID_TOKEN");
        }

        const now = new Date();
        const nowMs = now.getTime();

        // Expiration absolue
        if (session.expiresAt.getTime() <= nowMs) {
            await prisma.session.deleteMany({ where: { idSession: session.idSession } });
            throw new Error("SESSION_EXPIRED");
        }

        // Expiration par inactivité
        const inactiveFor =
            nowMs - session.lastActivityAt.getTime();
        if (inactiveFor > SESSION_INACTIVITY_MS) {
            await prisma.session.deleteMany({ where: { idSession: session.idSession } });
            throw new Error("SESSION_INACTIVE");
        }

        if (!session.user.isActive) {
            await prisma.session.deleteMany({ where: { idSession: session.idSession } });
            throw new Error("USER_INACTIVE");
        }

        // Glisser la fenêtre d'activité
        const refreshed = await prisma.session.updateMany({
            where: {
                idSession: session.idSession,
                expiresAt: { gt: now },
                lastActivityAt: { gte: new Date(nowMs - SESSION_INACTIVITY_MS) },
            },
            data: { lastActivityAt: now },
        });
        if (refreshed.count !== 1) throw new Error("INVALID_TOKEN");

        return {
            sessionId: session.idSession,
            user: this.mapUserAuth(session.user),
        };
    }

    /**
     * Déconnexion : suppression de la session (révocation immédiate).
     */
    async logout(token: string) {
        await prisma.session.deleteMany({
            where: { token },
        });
    }

    /**
     * Révoquer toutes les sessions d'un utilisateur
     * (ex. désactivation de compte, changement de mot de passe).
     */
    async revokeAllUserSessions(userId: string) {
        await prisma.session.deleteMany({
            where: { userId },
        });
    }
}

export default new AuthService();
