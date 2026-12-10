import { successResponse } from "../../helperFunctions/apiResponse.js";
import { removeResponseFields } from "../../helperFunctions/helperFunctions.js";
import CartService from "./cart.service.js";

class CartController {
  constructor(cartService = new CartService()) {
    this.cartService = cartService;
  }

  // arrow functions keep `this` when the router passes them as callbacks
  getCart = async (req, res) => {
    const { customer_id } = req.query;

    const { data } = await this.cartService.getCart(customer_id);

    return successResponse(
      res,
      removeResponseFields(data),
      200,
      "Cart was retrieved successfully!"
    );
  };

  getAllCarts = async (req, res) => {
    const { data, meta } = await this.cartService.getAllCarts(req.query);

    return successResponse(
      res,
      { carts: removeResponseFields(data), meta },
      200,
      "Carts were retrieved successfully!"
    );
  };

  createCart = async (req, res) => {
    const { customer_id } = req.body;

    const { data } = await this.cartService.createCart(customer_id);

    return successReponse(
      res,
      { cart: removeResponseFields(data) },
      200,
      "Cart retrieved successfully!"
    );
  };

  getCartById = async (req, res) => {
    const { cartId } = req.params;

    const { data } = await this.cartService.getCartById(cartId);

    return successResponse(
      res,
      removeResponseFields(data),
      200,
      "Cart was retrieved successfully!"
    );
  };

  // ----------- cart item creation
  addCartItem = async (req, res) => {
    const { variant_id } = req.body;
    const { customer_id } = req.body;

    const { cart_id, item } = await this.cartService.addCartItem(
      customer_id,
      variant_id,
    );
    const { cart_id: _itemCartId, ...itemFields } = item;

    return successResponse(
      res,
      { cart_id, item: removeResponseFields([itemFields])[0] },
      200,
      "Item was inserted into the bag succesfully!"
    );
  };

  updateCartItem = async (req, res) => {
    const { quantity } = req.body;
    const { cartId, variantId } = req.params;

    const { cart_id, item } = await this.cartService.updateCartItem(
      cartId,
      variantId,
      quantity
    );

    return successResponse(
      res,
      {
        cart_id,
        // item is null when it was removed (quantity 0) -> empty array
        item: item ? removeResponseFields([item])[0] : [],
      },
      200,
      "Cart was updated successfully!"
    );
  };

  removeCartItem = async (req, res) => {
    const { cartId, variantId } = req.params;

    const { items } = await this.cartService.removeCartItem(
      cartId,
      variantId
    );

    return successResponse(
      res,
      removeResponseFields(items),
      200,
      "Item was removed from the cart successfully!"
    );
  };
}

export default new CartController();

