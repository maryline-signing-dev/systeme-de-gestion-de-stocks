import { Router } from "express";
import permissionController from "./permission.controller";

const router = Router();

router.get("/", permissionController.listPermissions.bind(permissionController));

router.post("/", permissionController.createPermission.bind(permissionController));

router.get("/:idPerm", permissionController.getPermissionById.bind(permissionController));

router.put("/:idPerm", permissionController.updatePermission.bind(permissionController));

export default router;
