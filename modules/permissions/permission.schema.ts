import { z } from "zod";

export const createPermissionSchema = z.object({
    libelle: z.string().trim().min(2).max(191),
    descriptionPerm: z.string().trim().max(500).optional(),
});

export const updatePermissionSchema = createPermissionSchema.partial().refine(
    (value) => Object.keys(value).length > 0,
    { message: "Au moins une information doit être fournie." },
);
