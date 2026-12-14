import { Router } from "express";

import { validate } from "../../middleware/validate.js";
import { categoryController as controller } from "./category.controller.js";
import {
  createCategorySchema,
  categoryIdParamSchema,
  listQuerySchema,
  updateCategorySchema,
} from "./category.validator.js";
import { upload } from "../../config/multer.js";
import { adminMiddleware } from "../../middleware/requireRole.js";
import { requireAuth } from "../../middleware/requireAuth.js";

const router = Router();

// public
router.get("/", validate(listQuerySchema, "query"), controller.getAll);

// admin only
router.post("/bulk", requireAuth, adminMiddleware, upload.single("bulkCategories"), controller.bulkCreate);

// public
router.get("/top-level", controller.getTopLevel);

// public
router.get("/tree", controller.getTree);


// public
router.get(
  "/:id",
  validate(categoryIdParamSchema, "params"),
  controller.getById
);

// admin only
router.post("/", requireAuth, adminMiddleware, validate(createCategorySchema), controller.create);

// admin only
router.patch(
  "/:id",
  requireAuth,
  adminMiddleware,
  validate(categoryIdParamSchema, "params"),
  validate(updateCategorySchema),
  controller.updateCategories
);


// admin only
router.delete(
  "/:id",
  requireAuth,
  adminMiddleware,
  validate(categoryIdParamSchema, "params"),
  controller.delete
);


// public
router.get(
  "/:id/breadcrumb",
  validate(categoryIdParamSchema, "params"),
  controller.getBreadcrumb
);

// public
router.get(
  "/:id/descendants",
  validate(categoryIdParamSchema, "params"),
  controller.getDescendants
);

// public
router.get(
  "/:id/children",
  validate(categoryIdParamSchema, "params"),
  controller.getChildren
);


export default router;
