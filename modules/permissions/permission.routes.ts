import { Router } from "express";
import permissionController from "./permission.controller";
import { authenticate, requirePermission, requireRole } from "../authentification/auth.middleware";

const router = Router();

router.use(authenticate, requireRole("Superadministrateur"));

router.get("/", requirePermission("gérer les permissions"), permissionController.listPermissions.bind(permissionController));

router.post("/", requirePermission("gérer les permissions"), permissionController.createPermission.bind(permissionController));

router.get("/:idPerm", requirePermission("gérer les permissions"), permissionController.getPermissionById.bind(permissionController));

router.put("/:idPerm", requirePermission("gérer les permissions"), permissionController.updatePermission.bind(permissionController));

export default router;
