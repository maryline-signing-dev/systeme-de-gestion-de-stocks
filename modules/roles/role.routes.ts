import { Router } from "express";
import roleController from "./role.controllers";
import { authenticate, requirePermission, requireRole } from "../authentification/auth.middleware";

const router = Router();

router.use(authenticate, requireRole("Superadministrateur"));

router.get("/", requirePermission("gérer les rôles"), roleController.listRoles.bind(roleController));

router.post("/", requirePermission("gérer les rôles"), roleController.createRole.bind(roleController));

router.get("/:idRole", requirePermission("gérer les rôles"), roleController.getRoleById.bind(roleController));

router.put("/:idRole", requirePermission("gérer les rôles"), roleController.updateRole.bind(roleController));

/*
Désactiver un rôle PATCH /roles/:idRole/disable
 */
router.patch( "/:idRole/disable", requirePermission("gérer les rôles"), roleController.disableRole.bind(roleController)
);

/*
Réactiver un rôle PATCH /roles/:idRole/enable
 */
router.patch("/:idRole/enable", requirePermission("gérer les rôles"), roleController.enableRole.bind(roleController)
);

router.post("/:idRole/permissions", requirePermission("gérer les rôles"), roleController.associatePermission.bind(roleController));
router.delete("/:idRole/permissions/:permissionId", requirePermission("gérer les rôles"), roleController.dissociatePermission.bind(roleController));

export default router;
