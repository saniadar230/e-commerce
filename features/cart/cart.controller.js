import { successResponse } from "../../helperFunctions/apiResponse.js";
import { removeResponseFields } from "../../helperFunctions/helperFunctions.js";
import CartService from "./cart.service.js";

class CartController {
  constructor(cartService = new CartService()) {
    this.cartService = cartService;
  }

  // arrow functions keep `this` when the router passes them as callbacks
  getCart = async (req, res) => {
    const customerId = req.auth.id;

    const { data } = await this.cartService.getCart(customerId);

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
    const customerId = req.auth.id;

    const { data } = await this.cartService.createCart(customerId);

    return successResponse(
      res,
      { cart: removeResponseFields(data) },
      200,
      "Cart retrieved successfully!"
    );
  };

  getCartById = async (req, res) => {
    const { cartId } = req.params;
    const customerId = req.auth.id

    // passing authenticated customer id
    const { data } = await this.cartService.getCartById(cartId, customerId);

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
    const customerId = req.auth.id;

    const { cart_id, item } = await this.cartService.addCartItem(
      customerId,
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
    const customerId = req.auth.id


    const { cart_id, item } = await this.cartService.updateCartItem(
      cartId,
      variantId,
      quantity,
      customerId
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
    const customerId = req.auth.id;

    const { items } = await this.cartService.removeCartItem(
      cartId,
      variantId,
      customerId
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

