// order.controller.js
import { successResponse } from "../../helperFunctions/apiResponse.js";
import { OrderService } from "./order.service.js";
import { OrderRepository } from "./order.repository.js";
import CartRepository from "../cart/cart.repository.js";
import PaymentRepository from "../payments/payment.repository.js";

export class OrderController {
  constructor(orderService) {
    this.orderService = orderService;
  }

  // Admin
  getAllOrders = async (req, res) => {
    const { pageNo, pageSize, sortBy, customer_id } = req.query;
    const result = await this.orderService.getAllOrders(
      pageNo,
      pageSize,
      sortBy,
      customer_id
    );
    return successResponse(
      res,
      result.data,
      200,
      "Orders were retrieved successfully",
      result.pagination
    );
  };

  getOrderById = async (req, res) => {
    const customerId =
      req.auth.role === "admin" ? null : req.auth.id;

    const result = await this.orderService.getOrderById(req.params.orderId, customerId);
    return successResponse(res, result, 200, "Order was retrieved successfully");
  };

  // Customer
  createOrder = async (req, res) => {
    const customerId = req.auth.id;
    const {
      status,
      customerName,
      customerEmail,
      customerPhoneNum,
      delivery_address,
      paymentType,
    } = req.body;
    const idempotencyKey = req.get("Idempotency-Key");
    const result = await this.orderService.createOrder(
      customerId,
      status,
      customerName,
      customerEmail,
      customerPhoneNum,
      delivery_address,
      paymentType,
      idempotencyKey
    );
    // return res.redirect(303, result.payment_session.url);
    return successResponse(res, result, 201, "Order was created successfully");
  };

  // patch endpoint only for status from unpaid to paid

  updateOrderStatus = async (req, res) => {
    const result = await this.orderService.updateOrderStatus(
      req.params.orderId,
      req.body.status
    );

    return successResponse(res, result, 200, "order status is updated");
  };

  getCustomerOrders = async (req, res) => {
    const { pageNo, pageSize, sortBy } = req.query;

    // if role is admin id from the URL
    // and customer can see only its own orders
    const customerId =
      req.auth.role === "admin"
        ? req.query.customerId
        : req.auth.id

    const result = await this.orderService.getCustomerOrders(
      customerId,
      pageNo,
      pageSize,
      sortBy,
    );
    return successResponse(
      res,
      result.data,
      200,
      "Orders were retrieved successfully",
      result.pagination
    );
  };

  getCustomerOrderById = async (req, res) => {
    // customer can see only his orders 
    const customerId =
      req.auth.role === "admin"
        ? undefined
        : req.auth.id
    const result = await this.orderService.getOrderById(
      req.params.orderId,
      customerId,
    );
    return successResponse(res, result, 200, "Order was retrieved successfully");
  };

  cancelOrder = async (req, res) => {
    const result = await this.orderService.cancelOrder(
      req.params.orderId,
      req.body.customer_id
    );
    return successResponse(res, result, 200, "Order was cancelled");
  };
}

export const orderController = new OrderController(
  new OrderService(new OrderRepository(), new CartRepository(), new PaymentRepository())
);
