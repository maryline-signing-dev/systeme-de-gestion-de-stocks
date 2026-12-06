import { Router } from "express";
import roleController from "./role.controllers";

const router = Router();

router.get("/", roleController.listRoles.bind(roleController));

router.post("/", roleController.createRole.bind(roleController));

router.get("/:idRole", roleController.getRoleById.bind(roleController));

router.put("/:idRole", roleController.updateRole.bind(roleController));

/*
Désactiver un rôle PATCH /roles/:idRole/disable
 */
router.patch( "/:idRole/disable",roleController.disableRole.bind(roleController)
);

/*
Réactiver un rôle PATCH /roles/:idRole/enable
 */
router.patch("/:idRole/enable",roleController.enableRole.bind(roleController)
);

export default router;