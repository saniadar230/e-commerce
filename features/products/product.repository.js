// ========= productRepository ===========
// how to communicate with DB (products table)

import { BaseRepository } from "../../common/BaseRepository.js";
import pool from "../../db/db.js";

export class ProductRepository extends BaseRepository {
  // super access the base class constructor
  // id is NOT in the list, so nobody can change it

  constructor() {
    super("products", ["name", "description", "price", "image_url"]);
  }

  // -- override create (insert columns differ per table)
  async create(data) {
    const sql = `
            INSERT INTO ${this.tableName} ( name, description, price, image_url)
            VALUES ($1, $2, $3, $4)
            RETURNING *
        `;

    const result = await pool.query(sql, [
      data.name,
      data.description ?? null,
      data.price,
      data.image_url,
    ]);

    return result.rows[0];
  }

  // returns the names (from the given list) that already exist in the products table
  // it receives names, it returns map something so im suspecting its returning rows but how rows
  // 
  // 
  async findExistingNames(names) {
    const lowerNames = names.map((n) => n.toLowerCase());
    const { rows } = await pool.query(
      `SELECT name FROM products WHERE lower(name) = ANY($1::text[])`,
      [lowerNames]
    );
    return rows.map((r) => r.name);
  }

  async createProductWithClient(
    client = pool,
    { name, description, base_price, image_url }
  ) {
    const result = await client.query(
      `INSERT INTO products (name, description, price, image_url)
       VALUES($1, $2, $3, $4)
       RETURNING id, name, description, price as base_price, image_url`,
      [name, description, base_price, image_url]
    );

    return result.rows[0];
  }

  // -- override findAll: same as the parent + optional category filter
  // categoryId given  -> products of that category AND all its descendants
  // categoryId empty   -> all products
  // async findAll({ limit = 10, offset = 0, search = null } = {}) {
  //     const conditions = []
  //     const params = []

  //     // select * from products where name like '%abc%' AND price BETWEEN 100 AND 500
  //     // order by price asc;
  //     // FILTER 2: name search (case-insensitive)
  //     if (search) {
  //         params.push(`%${search}%`)
  //         conditions.push(`p.name ILIKE $${params.length}`)
  //     }

  //     const where = conditions.length ? `where ${conditions.join(" and ")}` : ""

  //     // QUERY 1: the page (name first so it looks sorted, id keeps it stable)
  //     const dataSql = `
  //     select p.* from ${this.tableName} p
  //     ${where}
  //     order by p.name, p.id
  //     limit $${params.length + 1} offset $${params.length + 2}
  // `
  //     // QUERY 2: total count with the same filters
  //     const countSql = `select count(*) from ${this.tableName} p ${where}`

  //     const [dataResult, countResult] = await Promise.all([
  //         pool.query(dataSql, [...params, limit, offset]),
  //         pool.query(countSql, params),
  //     ])

  //     return { data: dataResult.rows, total: Number(countResult.rows[0].count) }
  // }

  // -- override findall for search filters, name, price
}
