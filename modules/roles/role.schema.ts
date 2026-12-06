import { z } from "zod";

export const createRoleSchema = z.object({
    nomRole: z.string().trim().min(2).max(100),
    descriptionRole: z.string().trim().max(500).optional(),
});

export const updateRoleSchema = createRoleSchema.partial().refine(
    (value) => Object.keys(value).length > 0,
    { message: "Au moins une information doit être fournie." },
);

export const rolePermissionSchema = z.object({ permissionId: z.uuid() });
