import { Router } from "express";

import { validate } from "../../middleware/validate.js";
import { productController as controller } from "./product.controller.js";
import {
  createProductSchema,
  updateProductSchema,
  productIdParamSchema,
  listProductsQuerySchema,
} from "./product.validator.js";
import { upload } from "../../config/multer.js";
import { requireAuth } from "../../middleware/requireAuth.js";
import { adminMiddleware } from "../../middleware/requireRole.js";

const router = Router();

// GET    /products -- public route
router.get("/", validate(listProductsQuerySchema, "query"), controller.getAll);

// auth + admin only -- protected
router.post("/", requireAuth, adminMiddleware, validate(createProductSchema, "body"), controller.create);

// auth + admin only
router.post("/bulk", requireAuth, adminMiddleware, upload.single("bulkProducts"), controller.bulkCreate);


// get by id -- public
router.get(
  "/:id",
  validate(productIdParamSchema, "params"),
  controller.getById
);

// PATCH needs TWO validators: one for the :id in the URL, one for the body
// auth + admin only
router.patch(
  "/:id",
  requireAuth,
  adminMiddleware,
  validate(productIdParamSchema, "params"), // checks the :id in the URL
  validate(updateProductSchema, "body"), // checks the body (default)
  controller.update
);

// auth + admin only
router.delete(
  "/:id",
  requireAuth,
  adminMiddleware,
  validate(productIdParamSchema, "params"),
  controller.delete
);

export default router;
