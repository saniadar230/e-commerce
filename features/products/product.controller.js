// ========= productController ============
// read the data from req
// call the service
// sends the res

import { productService } from "./product.service.js";
import { successResponse } from "../../helperFunctions/apiResponse.js";
import { removeResponseFields } from "../../helperFunctions/helperFunctions.js";

class ProductController {
  constructor(service) {
    this.service = service;

    // routes lose `this` -> bind each method to ITSELF
    this.create = this.create.bind(this);
    this.getAll = this.getAll.bind(this);
    this.getById = this.getById.bind(this);
    this.update = this.update.bind(this);
    this.bulkCreate = this.bulkCreate.bind(this);
    this.delete = this.delete.bind(this);
  }

  // POST /products
  // Express 5 forwards async errors to the error handler automatically,
  // so no try/catch or next() is needed here
  async create(req, res) {
    const product = await this.service.create(req.body);

    return successResponse(
      res,
      removeResponseFields(product),
      201,
      "product created successfully"
    );
  }

  async bulkCreate(req, res) {
    const result = await this.service.bulkCreate(req.file);

    const created = result.summary.productsCreated;
    const skipped = result.skipped.length;

    // pick the message from what actually happened
    let message;
    if (created === 0) {
      message = "no new products created, all products already exist";
    } else if (skipped > 0) {
      message = `${created} product(s) created, ${skipped} skipped because they already exist`;
    } else {
      message = "products created successfully";
    }

    // 201 only when something was really created
    const status = created > 0 ? 201 : 200;

    return successResponse(res, removeResponseFields(result), status, message);
  }

  // GET /products?page=1&limit=10&search=abc
  async getAll(req, res) {
    // result = { data, meta }
    const result = await this.service.findAll(req.query);

    return successResponse(
      res,
      removeResponseFields(result.data),
      200,
      "Products were fetched successfully!",
      result.meta // pagination info (page, limit, total, totalPages)
    );
  }

  // GET /products/:id
  async getById(req, res) {
    const product = await this.service.findById(req.params.id);

    return successResponse(
      res,
      removeResponseFields(product),
      200,
      "product fetched successfully"
    );
  }

  // PATCH /products/:id
  async update(req, res) {
    const product = await this.service.update(req.params.id, req.body);

    return successResponse(
      res,
      removeResponseFields(product),
      200,
      "product updated successfully"
    );
  }

  // DELETE /products/:id
  async delete(req, res) {
    await this.service.delete(req.params.id);

    // nothing to return, so data is null
    return successResponse(res, null, 200, "product deleted successfully");
  }
}

export const productController = new ProductController(productService);
