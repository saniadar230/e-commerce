import express from "express";
import authController from "./auth.controller.js";
import { signupSchema, loginSchema } from "./auth.validator.js";
import { validate } from "../../middleware/validate.js"

const router = express.Router();

router.post(
    "/signup",
    validate(signupSchema),
    authController.signup
);

router.post("/login", validate(loginSchema), authController.login);

router.post("/refresh", authController.refresh);
router.post("/logout", authController.logout);

export default router;