import { z } from "zod";

export const loginSchema = z.object({
    email: z.email({
        error: "L'adresse email doit être sous la forme nom@domaine.extension.",
    }),
    password: z.string().min(1, {
        error: "Le mot de passe est obligatoire.",
    }),
});

export type LoginInput = z.infer<typeof loginSchema>;