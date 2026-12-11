import express from "express";
import { validate } from "../../middleware/validate.js";
import { orderController } from "./order.controller.js";
import {
  orderIdParamsSchema,
  createOrderSchema,
  customerOrderQuerySchema,
  customerOrdersQuerySchema,
  orderListQuerySchema,
  updateOrderSchema,
} from "./order.schema.js";
import { requireAuth } from "../../middleware/requireAuth.js";
import { customerMiddleware, adminMiddleware } from "../../middleware/requireRole.js";

export const customerOrderRouter = express.Router();

// ---------------------------------------------------------------------
// Customer routes (mounted at /orders)
// ---------------------------------------------------------------------

// Checkout: turns the active cart into an order + pending payment

// authenticated customers ---- right now not handling, guest session
customerOrderRouter.post(
  "/",
  requireAuth,
  customerMiddleware,
  validate(createOrderSchema, "body"),
  orderController.createOrder
);

// for now only admin can change it -- if payment is successfull -- i think we don't need it
customerOrderRouter.patch(
  "/:orderId",
  requireAuth,
  adminMiddleware,
  validate(orderIdParamsSchema, "params"),
  validate(updateOrderSchema, "body"),
  orderController.updateOrderStatus
);


// All orders (paginated)
// only admin
customerOrderRouter.get(
  "/",
  requireAuth,
  adminMiddleware,
  validate(orderListQuerySchema, "query"),
  orderController.getAllOrders
);

// Any order by id (items + payments)
customerOrderRouter.get(
  "/:orderId",
  requireAuth,
  validate(orderIdParamsSchema, "params"),
  orderController.getOrderById
);
