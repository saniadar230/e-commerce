import { categoryService } from "./category.service.js";
import { successResponse } from "../../helperFunctions/apiResponse.js";
import { removeResponseFields } from "../../helperFunctions/helperFunctions.js";

class CategoryController {
  constructor(service) {
    this.service = service;
  }

  getAll = async (req, res, next) => {
    const { pageNo, pageSize } = req.query;

    const { data, meta } = await this.service.findAll({ pageNo, pageSize });

    return successResponse(
      res,
      removeResponseFields(data),
      200,
      "Categories were retrieved successfully!",
      undefined,
      meta
    );
  };

  getById = async (req, res, next) => {
    const { id } = req.params;

    const category = await this.service.findById(id);

    return successResponse(
      res,
      removeResponseFields(category),
      200,
      "Category was retrieved successfully!"
    );
  };

  create = async (req, res, next) => {
    const { name, parent_id } = req.body;

    const category = await this.service.create({ name, parent_id });

    return successResponse(
      res,
      removeResponseFields(category),
      201,
      "Category created successfully!"
    );
  };

  updateCategories = async (req, res, next) => {
    const { id } = req.params;
    const { name } = req.body;

    const updatedData = await this.service.updateCategories(id, { name });

    return successResponse(
      res,
      removeResponseFields(updatedData),
      200,
      "Category updated successfully!"
    );
  };

  delete = async (req, res, next) => {
    const { id } = req.params;

    const deleted = await this.service.delete(id);

    return successResponse(
      res,
      removeResponseFields(deleted),
      200,
      "Category deleted successfully!"
    );
  };

  getTopLevel = async (req, res, next) => {
    const data = await this.service.findTopLevelCategories();

    return successResponse(
      res,
      removeResponseFields(data),
      200,
      "Top-level categories retrieved successfully!"
    );
  };

  async getBreadcrumb(req, res, next) {
    const { id } = req.params;

    const data = await this.service.findAncestorsById(id);

    return successResponse(
      res,
      removeResponseFields(data),
      200,
      "Category breadcrumb retrieved successfully!"
    );
  }

  async getDescendants(req, res, next) {
    const { id } = req.params;

    const data = await this.service.findDescendantsById(id);

    return successResponse(
      res,
      removeResponseFields(data),
      200,
      "Category descendants retrieved successfully!"
    );
  }

  async getChildren(req, res, next) {
    const { id } = req.params;

    const data = await this.service.findDirectChildren(id);

    return successResponse(
      res,
      removeResponseFields(data),
      200,
      "Category children retrieved successfully!"
    );
  }

  getTree = async (req, res, next) => {
    const data = await this.service.findCategoryTree();

    return successResponse(
      res,
      removeResponseFields(data),
      200,
      "Category tree retrieved successfully!"
    );
  };
}

export const categoryController = new CategoryController(categoryService); // value of service parameter
