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

  async validateCsvHeaders(content) {
    let headersString = "";

    for (let i = 0; i < content.length; i++) {
      if (content[i] === "\n") {
        headersString = content.slice(0, i);
        break;
      }
    }

    const currentHeaders = headersString.split(",").map((h) => h.trim());

    // check for unexpected headers
    for (const header of currentHeaders) {
      if (!allowedHeaders.includes(header)) {
        throw new ValidationError(`Unexpected CSV header: ${header}`);
      }
    }

    // check for required headers
    for (const header of allowedHeaders) {
      if (!currentHeaders.includes(header)) {
        throw new ValidationError(`Missing required header: ${header}`);
      }
    }

    // check for duplicate headers
    const uniqueHeaders = new Set(currentHeaders);
    if (uniqueHeaders.size !== currentHeaders.length) {
      throw new ValidationError("Duplicate CSV headers are not allowed.");
    }

    // check for empty headers
    if (currentHeaders.some((header) => header === "")) {
      throw new ValidationError("CSV contains empty headers.");
    }
  }

  async validateRowValues(content) {
    const rowStrings = [];

    let start = 0;

    for (let i = 0; i < content.length; i++) {
      if (content[i] === "\n") {
        rowStrings.push(content.slice(start, i));
        start = i + 1;
      }
    }

    // last row in the csv since it is missed due to having no newline(\n)
    if (start < content.length) {
      rowStrings.push(content.slice(start));
    }

    // Extract headers
    const headers = rowStrings[0].split(",").map((header) => header.trim());

    const rows = [];

    // Validate each row
    for (let i = 1; i < rowStrings.length; i++) {
      // skip blank lines
      if (rowStrings[i].trim() === "") continue;

      // trim every value
      const row = rowStrings[i].split(",").map((cell) => cell.trim());

      // Convert row into an object
      const rowData = {};

      for (let j = 0; j < headers.length; j++) {
        // headers[j] is the column name, row[j] is the cell in that column
        rowData[headers[j]] = row[j];
      }

      // Validate object against Joi schema
      const { error, value } = csvRowSchema.validate(rowData);

      if (error) {
        throw new ValidationError(`Row ${i + 1}: ${error.details[0].message}`);
      }

      rows.push({ ...value, line: i + 1 });
    }

    return rows;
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
        product.description !== row.description ||
        product.base_price !== row.base_price ||
        product.image_url !== row.image_url
      ) {
        throw new ValidationError(
          `Row ${row.line}: product "${row.product_name}" has a different description, base_price or image_url than its earlier rows`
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
    await this.validateCsvHeaders(content);

    // 3. validate every row against the Joi schema
    const rows = await this.validateRowValues(content);

    // 4. group rows into products
    const products = this.buildProducts(rows);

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

      result.skipped = skippedProducts.map((item) => item.name);
      return result;
    });
  }

  // ===== paginated list (+ optional category filter) =====
  async findAll(query = {}) {
    const { page, limit, offset } = getPagination(query);

    const searchColumn = "name";

    const { data, total } = await this.productRepository.findAll({
      limit,
      offset,
      search: query.search ?? null,
      searchColumn,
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
