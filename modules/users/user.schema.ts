import { z } from "zod";

export const createUserSchema = z.object({
    userName: z
        .string()
        .trim()
        .min(2, {
            error: "Le nom d'utilisateur doit contenir au moins 2 caractères."
        }),

    email: z.email({
        error: "L'adresse email doit être sous la forme nom@domaine.extension."
    }),

    password: z
        .string()
        .min(8, {
            error: "Le mot de passe doit contenir au moins 8 caractères."
        })
        .regex(/[A-Z]/, {
            error: "Le mot de passe doit contenir au moins une majuscule."
        })
        .regex(/[0-9]/, {
            error: "Le mot de passe doit contenir au moins un chiffre."
        })
        .regex(/[^A-Za-z0-9]/, {
            error: "Le mot de passe doit contenir au moins un caractère spécial."
        }),

    /**
     * Rôle à attribuer à la création (scénario administratif).
     * Optionnel : en l'absence de roleId, le rôle par défaut "visiteur" est attribué s'il existe.
     */
    roleId: z.string().uuid().optional(),
});

export type CreateUserInput = z.infer<typeof createUserSchema>;

export const updateUserSchema = z.object({
    userName: z.string().trim().min(2).optional(),
    email: z.email().optional(),
}).refine((value) => Object.keys(value).length > 0, {
    message: "Au moins une information doit être fournie.",
});

export const roleAssignmentSchema = z.object({ roleId: z.uuid() });
export const permissionAssignmentSchema = z.object({ permissionId: z.uuid() });
