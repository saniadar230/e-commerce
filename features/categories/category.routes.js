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

const router = Router();

router.get("/", validate(listQuerySchema, "query"), controller.getAll);
router.post("/bulk", upload.single("bulkCategories"), controller.bulkCreate);
router.get("/top-level", controller.getTopLevel);
router.get("/tree", controller.getTree);

router.get(
  "/:id",
  validate(categoryIdParamSchema, "params"),
  controller.getById
);
router.post("/", validate(createCategorySchema), controller.create);
router.patch(
  "/:id",
  validate(categoryIdParamSchema, "params"),
  validate(updateCategorySchema),
  controller.updateCategories
);

router.delete(
  "/:id",
  validate(categoryIdParamSchema, "params"),
  controller.delete
);

router.get(
  "/:id/breadcrumb",
  validate(categoryIdParamSchema, "params"),
  controller.getBreadcrumb
);
router.get(
  "/:id/descendants",
  validate(categoryIdParamSchema, "params"),
  controller.getDescendants
);
router.get(
  "/:id/children",
  validate(categoryIdParamSchema, "params"),
  controller.getChildren
);
export default router;
