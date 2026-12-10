import { NotFoundError } from "../../helperFunctions/apiError.js";
import { CategoryRepository } from "./category.repository.js";
import { buildMeta } from "../../common/pagination.js";

class CategoryService {
  constructor(repository) {
    this.categoryRepository = repository;
  }

  async findAll({ pageNo, pageSize }) {
    const { data, total } = await this.categoryRepository.findAll({
      pageNo,
      pageSize,
    });

    const meta = buildMeta({ pageNo, pageSize, total });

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

    return ancestors;
  }

  // ======== category + all its descendants
  async findDescendantsById(id) {
    const descendants = await this.categoryRepository.getAllDescendants(id);

    // same reason: parent is included, so empty = id doesn't exist
    if (descendants.length === 0) {
      throw new NotFoundError("category not found");
    }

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
