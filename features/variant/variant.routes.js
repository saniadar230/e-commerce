import { Router } from "express";
import { validate } from "../../middleware/validate.js";
import { variantController as controller } from "./variant.controller.js";
import { createVariantSchema, updateVariantSchema, variantIdParamSchema, listVariantQuerySchema } from "./variant.validator.js";
import { requireAuth } from "../../middleware/requireAuth.js";
import { adminMiddleware } from "../../middleware/requireRole.js";

const router = Router();

// admin only
router.post("/", requireAuth, adminMiddleware, validate(createVariantSchema, "body",), controller.create);

// public
router.get("/", validate(listVariantQuerySchema, "query",), controller.getAll);

// public
router.get("/:id", validate(variantIdParamSchema, "params"), controller.getById);
// admin only
router.patch("/:id", requireAuth, adminMiddleware, validate(variantIdParamSchema, "params"), validate(updateVariantSchema), controller.update);
// admin only
router.delete("/:id", requireAuth, adminMiddleware, validate(variantIdParamSchema, "params"), controller.remove);

export default router;