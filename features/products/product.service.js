// ======== ProductService ===========
// product depends on category (products.category_id) -> service needs TWO repositories
// both are injected through the constructor (dependency injection)

import {
  NotFoundError,
  ConflictError,
  ValidationError,
} from "../../helperFunctions/apiError.js";
import { ProductRepository } from "./product.repository.js";
import { CategoryRepository } from "../categories/category.repository.js";
import { buildMeta, getPagination } from "../../common/pagination.js";
import fs from "node:fs/promises";
import { allowedHeaders } from "./product.constants.js";
import { csvRowSchema } from "./product.validator.js";
import withTransaction from "../../helperFunctions/withTransaction.js";
import { VariantRepository } from "../variant/variant.repository.js";
import { AttributeRepository } from "../../attributes/attribute.repository.js";
import {
  validateCsvHeaders,
  validateRowValues,
} from "../../helperFunctions/helperFunctions.js";

class ProductService {
  constructor(
    repository,
    categoryRepository,
    variantRepository,
    attributeRepository
  ) {
    this.productRepository = repository;
    this.categoryRepository = categoryRepository;
    this.variantRepository = variantRepository;
    this.attributeRepository = attributeRepository;
  }

  async create(data) {
    return this.productRepository.create(data);
  }

  buildProducts(rows) {
    // key = lowercase product name, value = the product we are building
    const products = new Map();

    for (const row of rows) {
      // this makes the product unique
      const key = row.product_name.toLowerCase();

      // turn the attributes text into a list
      const attributes = this.parseAttributes(row.attributes, row.line);

      // first time we see this product name: create the product
      if (!products.has(key)) {
        products.set(key, {
          name: row.product_name,
          category_id: row.category_id,
          category_name: row.category_name,
          description: row.description,
          base_price: row.base_price,
          image_url: row.image_url,
          variants: [],
          seenCombinations: new Set(), // attribute combinations used so far
        });
      }

      const product = products.get(key);

      // rows of the same product must agree on the product-level fields
      if (
        product.category_id !== row.category_id ||
        product.description !== row.description ||
        product.base_price !== row.base_price ||
        product.image_url !== row.image_url
      ) {
        throw new ValidationError(
          `Row ${row.line}: product "${row.product_name}" has different category, description, base_price or image_url values than its earlier rows`
        );
      }

      // build a text key for this variant's attribute combination:
      // sort by name so "size:L|color:Red" and "color:Red|size:L" give the same key
      // [{"name": "size", value: "small"},]
      const combinationKey = attributes
        .map((a) => `${a.name.toLowerCase()}:${a.value.toLowerCase()}`)
        .sort()
        .join("|");

      // RULE 2: this combination must not already exist for this product
      if (product.seenCombinations.has(combinationKey)) {
        throw new ValidationError(
          `Row ${row.line}: product "${row.product_name}" already has a variant with these attributes`
        );
      }
      product.seenCombinations.add(combinationKey);

      // save the variant on the product
      product.variants.push({
        price: row.variant_price,
        quantity: row.quantity,
        attributes,
      });
    }

    // return the products as a plain list
    return [...products.values()];
  }

  parseAttributes(row, line) {
    // split "size:Large|color:Red" into ["size:Large", "color:Red"]
    const pairs = row.split("|");

    const result = [];
    const seenNames = new Set(); // attribute names already used in THIS variant

    for (const pair of pairs) {
      // split at the FIRST colon only, so values may contain colons
      const colonIndex = pair.indexOf(":");

      // no colon (or nothing before it) means the pair is malformed
      if (colonIndex < 1) {
        throw new ValidationError(
          `Row ${line}: invalid attribute "${pair}", expected name:value`
        );
      }

      const name = pair.slice(0, colonIndex).trim();
      const value = pair.slice(colonIndex + 1).trim();

      // both parts must have content
      if (!name || !value) {
        throw new ValidationError(
          `Row ${line}: invalid attribute "${pair}", expected name:value`
        );
      }

      // RULE 1: the same attribute name cannot appear twice in one variant
      const lowerName = name.toLowerCase();
      if (seenNames.has(lowerName)) {
        throw new ValidationError(
          `Row ${line}: attribute "${name}" appears more than once in the same variant`
        );
      }
      seenNames.add(lowerName);

      result.push({ name, value });
    }

    return result;
  }

  async assertUniqueAndSkipped(products) {
    // don't reject the whole file ---- unique one's should enter and duplicate one's discarded from the file

    // ask the DB which of these names are already taken
    const existing = await this.productRepository.findExistingNames(
      products.map((p) => p.name)
    );

    // db is not returning the names(existing == array of items) in lower .lowerCase works on strings -- to maintain consistancy we need to convert it into lower case
    const dbProducts = existing.map((key) => key.toLowerCase());
    // dbProducts is an array, products is an array
    // filter on products that are not in db (dbProducts) -- skip the products that are already in db and keep the one's that are not in db
    // which are not in db products takee thattt one's
    const uniqueProducts = products.filter(
      (product) => !dbProducts.includes(product.name.toLowerCase())
    );
    const skippedProducts = products.filter((product) =>
      dbProducts.includes(product.name.toLowerCase())
    );

    return { uniqueProducts, skippedProducts };
  }

  async bulkCreate(data) {
    // 1. read the uploaded file
    const content = await fs.readFile(`uploads/${data.filename}`, "utf-8");

    // 2. check the header row
    await validateCsvHeaders(content, allowedHeaders);

    // 3. validate every row against the Joi schema
    const rows = await validateRowValues(content, csvRowSchema);

    // find unique category names and look up their existence in the db
    const uniqueCategoryNames = new Set();
    for (const row of rows) {
      uniqueCategoryNames.add(row.category_name.toLowerCase());
    }
    const categories = await this.categoryRepository.findActiveByNames([
      ...uniqueCategoryNames,
    ]);

    // convert to array to find skipped
    const validCategories = categories.map((category) =>
      category.name.toLowerCase()
    );

    const skipped = [];
    const categoryRows = [];

    for (const row of rows) {
      if (!validCategories.includes(row.category_name.toLowerCase())) {
        skipped.push({
          row: row.line,
          product_name: row.product_name,
          category_name: row.category_name,
        });
        continue;
      }

      const category = categories.find(
        (category) =>
          category.name.toLowerCase() === row.category_name.toLowerCase()
      );

      categoryRows.push({
        ...row,
        category_id: category.id,
      });
    }

    // 5. group only rows whose category names resolved to active categories
    const products = this.buildProducts(categoryRows);

    // 5. make sure only unique colums/products should go in db
    const { uniqueProducts, skippedProducts } =
      await this.assertUniqueAndSkipped(products);

    // 6. save everything in ONE transaction: if anything fails, nothing is saved
    return await withTransaction(async (client) => {
      const result = {
        summary: {
          productsCreated: 0,
          variantsCreated: 0,
          attributesCreated: 0,
        },
        data: [],
        skipped: [],
      };

      for (const p of uniqueProducts) {
        const product = await this.productRepository.createProductWithClient(
          client,
          p
        );

        result.summary.productsCreated++;

        const createdVariants = [];

        for (const v of p.variants) {
          const variant = await this.variantRepository.createVariantWithClient(
            client,
            product.id,
            v
          );

          result.summary.variantsCreated++;

          const createdAttributes = [];

          for (const attr of v.attributes) {
            const attribute =
              await this.attributeRepository.createAttributesWithClient(
                client,
                variant.id,
                attr
              );

            result.summary.attributesCreated++;
            createdAttributes.push(attribute);
          }

          createdVariants.push({
            ...variant,
            attributes: createdAttributes,
          });
        }

        result.data.push({
          ...product,
          variants: createdVariants,
        });
      }

      result.skipped = [
        ...skipped,
        ...skippedProducts.map((item) => ({
          product_name: item.name,
          reason: "product already exists",
        })),
      ];
      return result;
    });
  }

  // ===== paginated list (+ optional category filter) =====
  async findAll(query = {}) {
    const { page, limit, offset } = getPagination(query);

    const { data, total } = await this.productRepository.findAll({
      limit,
      offset,
      search: query.search ?? null,
      categoryId: query.category_id,
    });

    return {
      data,
      meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
    };
  }

  async findById(id) {
    const product = await this.productRepository.findById(id);

    if (!product) {
      throw new NotFoundError("product not found");
    }

    return product;
  }

  async update(id, data) {
    const updated = await this.productRepository.patch(id, data, true);

    if (!updated) {
      throw new NotFoundError("product not found");
    }

    return updated;
  }

  async delete(id) {
    try {
      const deleted = await this.productRepository.delete(id);
      if (!deleted) throw new NotFoundError("product not found");
      return deleted;
    } catch (error) {
      // 23503 = foreign key violation (variants still point to this product)
      if (error.code === "23503") {
        throw new ConflictError("product has variants, delete them first");
      }
      throw error;
    }
  }
}

// instances: both repositories are given to the service ----- dependency injection
const productRepository = new ProductRepository();
const categoryRepository = new CategoryRepository();
const variantRepository = new VariantRepository();
const attributeRepository = new AttributeRepository();

export const productService = new ProductService(
  productRepository,
  categoryRepository,
  variantRepository,
  attributeRepository
);
