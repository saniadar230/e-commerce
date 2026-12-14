// ========= categoryRepository ===========
// how to communicate with DB

import { BaseRepository } from "../../common/BaseRepository.js";
import pool from "../../db/db.js";
import withTransaction from "../../helperFunctions/withTransaction.js";

export class CategoryRepository extends BaseRepository {
  constructor() {
    super("categories", ["name"]);
  }

  async create({ name, parent_id, code, client = pool }) {
    const result = await client.query(
      `
      INSERT INTO ${this.tableName} (parent_id, name, code)
      VALUES ($1, $2, $3)
      RETURNING *`,
      [parent_id, name, code]
    );

    return result.rows[0];
  }

  async checkExistingCodes(client = pool, valuesArray) {
    const valuesString = valuesArray
      .map((value) => {
        return `'${value.code.toLowerCase()}'`;
      })
      .join(",");

    const result = await client.query(
      `SELECT code FROM categories WHERE code IN (${valuesString});`
    );

    return result.rows;
  }

  async getTopLevelCategories() {
    const sql = `select * from ${this.tableName} where parent_id is null and is_deleted = false order by id`;
    const result = await pool.query(sql);
    return result.rows;
  }

  async getAllAncestors(id) {
    const sql = `
    WITH RECURSIVE category_tree AS (
        -- root
      SELECT id, name, parent_id FROM categories
      WHERE id = $1 AND is_deleted = false
      
      UNION ALL
      
      SELECT c.id, c.name, c.parent_id FROM categories c
      INNER JOIN category_tree ON 
      category_tree.parent_id = c.id
      WHERE c.is_deleted = false
	  )
    SELECT * FROM  category_tree;`;
    const result = await pool.query(sql, [id]);
    return result.rows;
  }

  async getAllDescendants(id) {
    const sql = `
    WITH RECURSIVE category_tree AS (
      SELECT id, name, parent_id FROM categories
      WHERE id = $1
      
      UNION ALL
      
      SELECT c.id, c.name, c.parent_id FROM categories c
      INNER JOIN category_tree ON 
      category_tree.id = c.parent_id
	  )
    SELECT * FROM  category_tree where id != $1;`;
    const result = await pool.query(sql, [id]);
    return result.rows;
  }

  // Direct children only (where parent_id = $1). ==== for a menu click Electronics, see Phones and Laptops.

  async getDirectChildren(parentId) {
    // children = rows whose parent_id is the given id
    const sql = `select * from ${this.tableName} where parent_id = $1 order by name`;
    const result = await pool.query(sql, [parentId]);
    return result.rows;
  }

  // full tree for a mega menu

  async getAllCategoriesByPath() {
    // ordering by path puts every parent right before its children
    const sql = `select * from ${this.tableName} order by path`;
    const result = await pool.query(sql);
    return result.rows;
  }

  async getAllCategories() {
    const sql = `
    SELECT *
    FROM ${this.tableName}
    WHERE is_deleted = false
    ORDER BY parent_id NULLS FIRST;`;
    const result = await pool.query(sql);
    return result.rows;
  }

  async findActiveByNames(names) {
    const namesString = names
      .map((name) => `'${name.toLowerCase()}'`)
      .join(", ");

    const result = await pool.query(
      `SELECT id, name
       FROM ${this.tableName}
       WHERE is_deleted = false
       AND LOWER(name) IN (${namesString})`
    );

    return result.rows;
  }
}
