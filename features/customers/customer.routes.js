// customer.routes.js
import express from "express";
import {
  updateCustomerSchema,
} from "./customer.schema.js";
import { getListSchema, idSchema } from "../../schemas/common.js";
import { validate } from "../../middleware/validate.js";
import customerController from "./customer.controller.js"; // default export now
import { requireAuth } from "../../middleware/requireAuth.js";
import { requireCustomerOwnerOrAdmin } from "../../middleware/requireCustomerOwnerOrAdmin.js";

import { adminMiddleware } from "../../middleware/requireRole.js";
const customerRouter = express.Router();

// /customers
// only admin can see rigestered customers
customerRouter
  .route("/")
  .get(requireAuth, adminMiddleware, validate(getListSchema, "query"), customerController.getAllCustomers)
// admin don't have to create customers --- customers are creating via auth
// .post(
//   validate(createCustomerSchema, "body"),
//   customerController.createCustomer
// );

// /customers/:id
customerRouter
  .route("/:id")
  .get(requireAuth, validate(idSchema, "params"), requireCustomerOwnerOrAdmin, customerController.getCustomerById)
  .patch(
    requireAuth,
    validate(idSchema, "params"),
    requireCustomerOwnerOrAdmin,
    validate(updateCustomerSchema, "body"),
    customerController.updateCustomer
  )


  // only admin can delete customers 
  .delete(requireAuth, adminMiddleware, validate(idSchema, "params"), customerController.deleteCustomer);

export default customerRouter;