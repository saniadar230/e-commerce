import { Router } from "express";
import { validate } from "../middleware/validate.js";
import { attributeController } from "./attribute.controller.js";
import {
    createAttributeSchema, updateAttributeSchema,
    attributeIdParamSchema, listAttributeQuerySchema,
} from "./attribute.validator.js";
import { requireAuth } from "../middleware/requireAuth.js";
import { adminMiddleware } from "../middleware/requireRole.js";

const router = Router();

// admin only
router.post("/", requireAuth, adminMiddleware, validate(createAttributeSchema), attributeController.create);

// public
router.get("/", validate(listAttributeQuerySchema, "query"), attributeController.getAll);

// public
router.get("/:id", validate(attributeIdParamSchema, "params"), attributeController.getById);

// admin only
router.patch("/:id", requireAuth, adminMiddleware, validate(attributeIdParamSchema, "params"), validate(updateAttributeSchema), attributeController.update);

// admin only
router.delete("/:id", requireAuth, adminMiddleware, validate(attributeIdParamSchema, "params"), attributeController.delete);

export default router;