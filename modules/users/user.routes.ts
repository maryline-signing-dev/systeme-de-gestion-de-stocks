import { Router } from "express";
import userController from "./user.controller";
import userService from "./user.service";

const router = Router();

/*
Consultation transversale
GET /users
*/
router.get("/", userController.listUsers.bind(userController));


/*
Créer un utilisateur
POST /users
 */
router.post("/", userController.createUser.bind(userController));

/*
Rechercher des utilisateurs par leur nom
GET /users/search?name=...
 */
router.get("/search", userController.searchUsersByName.bind(userController));

/*
Rechercher des utilisateurs par leur identifiant
GET /users/:idUser
 */
router.get("/:idUser", userController.getUsersById.bind(userController));

/*
Modifier un utilisateur
PUT /users/:idUser
 */
router.put("/:idUser", userController.updateUser.bind(userController));

/*
Désactiver un utilisateur
PATCH /users/:idUser/disable
 */
router.patch(
    "/:idUser/disable",
    userController.disableUser.bind(userController)
);

 


/*
Réactiver un utilisateur
PATCH /users/:idUser/enable
 */
router.patch(
    "/:idUser/enable",
    userController.enableUser.bind(userController)
);

export default router;