import withTransaction from "../../helperFunctions/withTransaction.js";
import {
  ConflictError,
  NotFoundError,
  ValidationError,
  ForbiddenError,
} from "../../helperFunctions/apiError.js";
import CartRepository from "./cart.repository.js";
import { getPagination, buildMeta } from "../../common/pagination.js"; // adjust path

class CartService {
  constructor(cartRepository = new CartRepository()) {
    this.cartRepository = cartRepository;
  }

  //cart owner access
  #assertCartOwner(cart, customerId) {
    if (cart.customer_id !== customerId) {
      throw new ForbiddenError("You don't have permission to access this cart");
    }
  }

  // ===== private helpers (shared checks) =====
  async #assertCustomerExists(customerId, options) {
    const customer = await this.cartRepository.findActiveCustomer(
      customerId,
      options
    );
    if (!customer) throw new NotFoundError("Customer not found");
  }

  async #getVariantOrThrow(variantId, options) {
    const variant = await this.cartRepository.findVariant(variantId, options);
    if (!variant) throw new NotFoundError("Variant not found");
    return variant;
  }

  async #getActiveCartOrThrow(customerId, options) {
    const cart = await this.cartRepository.findActiveCart(customerId, {
      ...options,
      forUpdate: true,
    });
    if (!cart) throw new NotFoundError("Active cart not found");
    return cart;
  }

  // ===== get cart (paginated) =====
  async getCart(customer_id) {
    await this.#assertCustomerExists(customer_id);

    // 1. Find the active cart
    let cart = await this.cartRepository.findActiveCart(customer_id);

    if (!cart) {
      cart = await this.cartRepository.createCart(customer_id);
    }

    const items = await this.cartRepository.findCartProductsWithoutPagination(
      cart.id
    );

    const { id, ...cartFields } = cart;
    return { data: { cart_id: id, ...cartFields, items } };
  }

  async createCart(customer_id) {
    // -- step 1: customer must exist
    await this.#assertCustomerExists(customer_id);

    // -- step 2: get the active cart id (new or existing)
    const { id } = await this.cartRepository.create(customer_id);

    // -- step 3: load the cart and its items (empty for a new cart)
    const foundCart = await this.cartRepository.findById(id);
    const items = await this.cartRepository.findCartProductsWithoutPagination(
      id
    );

    // -- step 4: same response shape in both cases
    const { id: cartId, ...cartFields } = foundCart;
    return { data: { cart_id: cartId, ...cartFields, items } };
  }

  async getCartById(cart_id, customerId) {
    const cart = await this.cartRepository.findCartById(cart_id);
    if (!cart) throw new NotFoundError("Cart not found");

    this.#assertCartOwner(cart, customerId);

    const items = await this.cartRepository.findCartProductsWithoutPagination(
      cart.id
    );

    const { id, ...cartFields } = cart;
    return { data: { cart_id: id, ...cartFields, items } };
  }

  async getAllCarts(query = {}) {
    // page / limit / offset math lives in one place
    const { pageNo, pageSize, limit, offset } = getPagination(query);
    const { customer_id, search = "", sortBy = "asc" } = query;

    const { data, total } = await this.cartRepository.findAll({
      limit,
      offset,
      customer_id,
      search,
      sortBy,
    });

    const meta = buildMeta({ pageNo, pageSize, total });

    // an empty result on page 1 is fine; only reject pages past the end
    if (total > 0 && pageNo > meta.totalPages)
      throw new ValidationError(
        `Page number cannot be greater than total number of pages: ${meta.totalPages}`
      );

    return { data, meta };
  }

  // ===== add cart item =====
  async addCartItem(customer_id, variant_id) {
    return withTransaction(async (client) => {
      let cart;
      cart = await this.cartRepository.findActiveCart(customer_id, {
        client,
        forUpdate: false,
      });
      if (!cart) {
        cart = await this.cartRepository.createCart(customer_id, client);
      }

      if (cart.status !== "active") {
        throw new ConflictError("Cannot add items to an inactive cart");
      }

      // Check the variant while holding a share lock so stock stays valid
      // through the item insert.
      const variant = await this.#getVariantOrThrow(variant_id, { client });
      if (variant.quantity < 1) {
        throw new ConflictError("Variant is out of stock");
      }

      // Insert the item or increment its quantity atomically.
      const item = await this.cartRepository.addItem(
        cart.id,
        variant_id,
        variant.quantity,
        { client }
      );

      if (!item) {
        throw new ConflictError(
          "Cart quantity cannot exceed 10 or available inventory"
        );
      }
      await this.cartRepository.touch(cart.id, { client });

      const updatedCart = await this.cartRepository.findCartById(cart.id, {
        client,
      });
      const items = await this.cartRepository.findCartProductsWithoutPagination(
        cart.id,
        client
      );
      const { id, ...cartFields } = updatedCart;

      return { cart_id: id, ...cartFields, items };
    });
  }

  // ===== update item =====
  async updateCartItem(cart_id, variant_id, quantity, customerId) {
    return withTransaction(async (client) => {
      const cart = await this.cartRepository.findCartById(cart_id, {
        client,
        forUpdate: true,
      });
      if (!cart) throw new NotFoundError("Cart not found");

      this.#assertCartOwner(cart, customerId);

      if (cart.status !== "active") {
        throw new ConflictError("Cannot update an inactive cart");
      }

      // Verify the variant exists and hold its stock stable for this update.
      const variant = await this.#getVariantOrThrow(variant_id, { client });

      if (quantity > variant.quantity) {
        throw new ConflictError(
          "Requested quantity exceeds available inventory"
        );
      }

      // Quantity 0 removes the item.
      if (quantity === 0) {
        const removed = await this.cartRepository.removeItem(
          cart_id,
          variant_id,
          {
            client,
          }
        );
        if (!removed) throw new NotFoundError("Cart item not found");

        await this.cartRepository.touch(cart_id, { client });

        return { cart_id, item: null };
      }

      // 4b. anything else updates the item
      const item = await this.cartRepository.updateItemQuantity(
        cart_id,
        variant_id,
        quantity,
        { client }
      );
      if (!item) throw new NotFoundError("Cart item not found");

      await this.cartRepository.touch(cart_id, { client });

      return { cart_id, item };
    });
  }

  // ===== remove item =====
  async removeCartItem(cart_id, variant_id, customerId) {
    return withTransaction(async (client) => {
      const cart = await this.cartRepository.findCartById(cart_id, {
        client,
        forUpdate: true,
      });
      if (!cart) throw new NotFoundError("Cart not found");

      this.#assertCartOwner(cart, customerId);

      if (cart.status !== "active") {
        throw new ConflictError("Cannot remove items from an inactive cart");
      }

      const item = await this.cartRepository.removeItem(cart_id, variant_id, {
        client,
      });
      if (!item) throw new NotFoundError("Cart item not found");

      await this.cartRepository.touch(cart_id, { client });
      const items = await this.cartRepository.findCartProductsWithoutPagination(
        cart_id,
        client
      );

      return { cart_id, items };
    });
  }
}

export default CartService;
