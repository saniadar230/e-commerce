import express from "express";
import cartController from "./cart.controller.js"; // default export now
import {
  addCartItemSchema,
  cartItemParamsSchema,
  getAllCartsQuerySchema,
  getCartSchema,
  updateCartItemSchema,
  getCartByIdSchema,
} from "./cart.schema.js";
import { validate } from "../../middleware/validate.js";

const adminCartRouter = express.Router();
const cartRouter = express.Router();

adminCartRouter.get(
  "/",
  validate(getAllCartsQuerySchema, "query"),
  cartController.getAllCarts
);

cartRouter.post(
  "/",
  validate(getCartSchema, "body"),
  cartController.createCart
)

cartRouter.get(
  "/current",
  validate(getCartSchema, "query"),
  cartController.getCart
);

cartRouter.get(
  "/:cartId",
  validate(getCartByIdSchema, "params"),
  cartController.getCartById
);

cartRouter.post(
  "/:cartId/items",
  validate(getCartByIdSchema, "params"),
  validate(addCartItemSchema, "body"),
  cartController.addCartItem
);

cartRouter.patch(
  "/:cartId/items/:variantId",
  validate(cartItemParamsSchema, "params"),
  validate(updateCartItemSchema, "body"),
  cartController.updateCartItem
);

cartRouter.delete(
  "/:cartId/items/:variantId",
  validate(cartItemParamsSchema, "params"),
  cartController.removeCartItem
);

export { adminCartRouter };
export default cartRouter;

