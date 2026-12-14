import express from "express";
import cartController from "./cart.controller.js"; // default export now
import {
  addCartItemSchema,
  cartItemParamsSchema,
  getAllCartsQuerySchema,
  updateCartItemSchema,
  getCartByIdSchema,
} from "./cart.schema.js";
import { validate } from "../../middleware/validate.js";
import { requireAuth } from "../../middleware/requireAuth.js";
import {
  customerMiddleware,
  adminMiddleware,
} from "../../middleware/requireRole.js";

const cartRouter = express.Router();

// all customer routes below are protected
cartRouter.use(requireAuth, customerMiddleware);


adminCartRouter.get(
  "/",
  requireAuth,
  adminMiddleware,
  validate(getAllCartsQuerySchema, "query"),
  cartController.getAllCarts
);

cartRouter.get(
  "/current",
  requireAuth,
  customerMiddleware,
  cartController.getCart
);

cartRouter.get(
  "/:cartId",
  requireAuth,
  customerMiddleware,
  validate(getCartByIdSchema, "params"),
  cartController.getCartById
);

cartRouter.post(
  "/items",
  requireAuth,
  customerMiddleware,
  validate(addCartItemSchema, "body"),
  cartController.addCartItem
);

cartRouter.patch(
  "/:cartId/items/:variantId",
  requireAuth,
  customerMiddleware,
  validate(cartItemParamsSchema, "params"),
  validate(updateCartItemSchema, "body"),
  cartController.updateCartItem
);

cartRouter.delete(
  "/:cartId/items/:variantId",
  requireAuth,
  customerMiddleware,
  validate(cartItemParamsSchema, "params"),
  cartController.removeCartItem
);

export default cartRouter;
