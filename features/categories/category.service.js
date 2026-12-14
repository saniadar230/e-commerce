import { NotFoundError } from "../../helperFunctions/apiError.js";
import { CategoryRepository } from "./category.repository.js";
import { buildMeta, getPagination } from "../../common/pagination.js";
import { allowedHeaders } from "./category.constant.js";
import {
  validateCsvHeaders,
  validateRowValues,
} from "../../helperFunctions/helperFunctions.js";
import fs from "node:fs/promises";
import { csvRowSchema } from "./category.validator.js";

class CategoryService {
  constructor(repository) {
    this.categoryRepository = repository;
  }

  async findAll({ pageNo, pageSize }) {
    const pagination = getPagination({ pageNo, pageSize });
    const { data, total } = await this.categoryRepository.findAll({
      limit: pagination.limit,
      offset: pagination.offset,
    });

    const meta = buildMeta({
      pageNo: pagination.pageNo,
      pageSize: pagination.pageSize,
      total,
    });

    return {
      data,
      meta,
    };
  }

  async findById(id) {
    const category = await this.categoryRepository.findById(id);

    if (!category) {
      throw new NotFoundError("category not found");
    }

    return category;
  }

  async create({ name, parent_id }) {
    if (parent_id !== null) {
      const parent = await this.categoryRepository.findById(parent_id);

      if (!parent) {
        throw new NotFoundError("Parent Category was not found!");
      }
    }

    return this.categoryRepository.create({ name, parent_id });
  }

  buildCategories(rows) {
    const categoriesMap = new Map();

    for (const row of rows) {
      const key = row.parent_code?.toLowerCase() ?? null;

      if (categoriesMap.has(key)) {
        const categoriesArray = categoriesMap.get(key);
        categoriesArray.push({
          name: row.name,
          code: row.code.toLowerCase(),
          parent_code: row.parent_code?.toLowerCase() ?? null,
        });
        categoriesMap.set(key, categoriesArray);
      } else {
        categoriesMap.set(key, [
          {
            name: row.name,
            code: row.code.toLowerCase(),
            parent_code: row.parent_code?.toLowerCase() ?? null,
          },
        ]);
      }
    }

    return categoriesMap;
  }

  async insertCategoryTree(
    category,
    categoriesMap,
    parent_id = null,
    inserted
  ) {
    console.log(inserted);
    const createdCategory = await this.categoryRepository.create({
      name: category.name,
      parent_id,
      code: category.code,
    });
    inserted.push(createdCategory);

    const children = categoriesMap.get(category.code) || [];

    for (const child of children) {
      await this.insertCategoryTree(
        child,
        categoriesMap,
        createdCategory.id,
        inserted
      );
    }
  }

  async bulkCreate(data) {
    const content = await fs.readFile(`uploads/${data.filename}`, "utf-8");

    await validateCsvHeaders(content, allowedHeaders);

    const rows = await validateRowValues(content, csvRowSchema);

    const codesToSkip = await this.categoryRepository.checkExistingCodes(
      undefined,
      rows
    );

    const codesToSkipArray = codesToSkip.map((obj) => obj.code);
    const skipped = rows.filter((row) =>
      codesToSkipArray.includes(row.code.toLowerCase())
    );
    const rowsToInsert = rows.filter(
      (row) => !codesToSkipArray.includes(row.code.toLowerCase())
    );

    // group rows into categories
    const categoriesMap = this.buildCategories(rowsToInsert);

    const roots = categoriesMap.get(null) || [];

    const inserted = [];

    for (const root of roots) {
      await this.insertCategoryTree(root, categoriesMap, null, inserted);
    }

    return {
      inserted,
      summary: {
        created: inserted.length,
        skipped: skipped.length,
      },
    };
  }

  async updateCategories(id, data) {
    const updated = await this.categoryRepository.patch(id, data);

    if (!updated) {
      throw new NotFoundError("Category not found");
    }

    return updated;
  }

  async delete(id) {
    const deleted = await this.categoryRepository.delete(id);

    if (!deleted) {
      throw new NotFoundError("category not found");
    }

    return deleted;
  }

  async findTopLevelCategories() {
    return this.categoryRepository.getTopLevelCategories();
  }

  // ======== breadcrumb: category + all its ancestors
  async findAncestorsById(id) {
    const ancestors = await this.categoryRepository.getAllAncestors(id);

    // result always includes the category itself, so empty = id doesn't exist
    if (ancestors.length === 0) {
      throw new NotFoundError("category not found");
    }

    return ancestors.reverse();
  }

  // ======== category + all its descendants
  async findDescendantsById(id) {
    const category = await this.categoryRepository.findById(id);

    if (!category) {
      throw new NotFoundError("Category not found");
    }

    const descendants = await this.categoryRepository.getAllDescendants(id);

    return descendants;
  }

  // ======== direct children of a parent
  async findDirectChildren(parentId) {
    // a leaf category has no children (valid), so check the parent itself first
    await this.findById(parentId); // throws 404 if parent doesn't exist

    return this.categoryRepository.getDirectChildren(parentId);
  }

  async findCategoryTree() {
    const result = await this.categoryRepository.getAllCategories();
    const categories = result;

    const tree = [];
    const categoryMap = new Map();

    for (const category of categories) {
      const hasParentId = categoryMap.has(category.parent_id);
      if (hasParentId) {
        const childrenArray = categoryMap.get(category.parent_id);
        childrenArray.push(category);
        categoryMap.set(category.parent_id, childrenArray);
      } else {
        categoryMap.set(category.parent_id, [category]);
      }
    }

    const rootNodes = categoryMap.get(null);

    function buildTree(category) {
      const childRows = categoryMap.get(category.id) || [];
      const children = [];

      for (const child of childRows) {
        children.push(buildTree(child));
      }

      return {
        id: category.id,
        name: category.name,
        children,
      };
    }

    for (const node of rootNodes) {
      tree.push(buildTree(node));
    }

    return tree;
  }
}

const categoryRepository = new CategoryRepository();
export const categoryService = new CategoryService(categoryRepository);
