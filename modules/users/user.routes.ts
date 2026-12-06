import { Router } from "express";
import userController from "./user.controller";
import { authenticate, requirePermission, requireRole } from "../authentification/auth.middleware";

const router = Router();

router.use(authenticate, requireRole("Superadministrateur"), requirePermission("gérer les utilisateurs"));

router.get("/", userController.listUsers.bind(userController));
router.post("/", userController.createUser.bind(userController));
router.get("/search", userController.searchUsersByName.bind(userController));
router.get("/:idUser", userController.getUsersById.bind(userController));
router.put("/:idUser", userController.updateUser.bind(userController));
router.patch("/:idUser/disable", userController.disableUser.bind(userController));
router.patch("/:idUser/enable", userController.enableUser.bind(userController));
router.post("/:idUser/roles", userController.assignRole.bind(userController));
router.delete("/:idUser/roles/:roleId", userController.removeRole.bind(userController));
router.post("/:idUser/permissions", userController.associatePermission.bind(userController));
router.delete("/:idUser/permissions/:permissionId", userController.dissociatePermission.bind(userController));

export default router;
