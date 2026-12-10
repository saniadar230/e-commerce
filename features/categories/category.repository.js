// ========= categoryRepository ===========
// how to communicate with DB

import { BaseRepository } from "../../common/BaseRepository.js";
import pool from "../../db/db.js";
import withTransaction from "../../helperFunctions/withTransaction.js";

export class CategoryRepository extends BaseRepository {
  constructor() {
    super("categories", ["name"]);
  }

  async create({ name, parent_id, client = pool }) {
    const result = await client.query(
      `
      INSERT INTO ${this.tableName} (parent_id, name)
      VALUES ($1, $2)
      RETURNING *`,
      [parent_id, name]
    );
  }

  async getTopLevelCategories() {
    const sql = `select * from ${this.tableName} where parent_id is null order by id`;
    const result = await pool.query(sql);
    return result.rows;
  }

  async getAllAncestors(id) {
    // @> contains in sql
    const sql = `select * from ${this.tableName} where path @> (select path from ${this.tableName} where id = $1) order by nlevel(path)`;
    const result = await pool.query(sql, [id]);
    return result.rows;
  }

  async getAllDescendants(id) {
    const sql = `select * from ${this.tableName} where path <@ (select path from ${this.tableName} where id = $1) order by path`;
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
}
