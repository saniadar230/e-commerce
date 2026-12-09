


// Also, your current rotation resets the seven - day expiration on every refresh.

// ------------- need to look at it



// dependancy injection  solves the problem of tight coupling

// how clasess are coupled and who can control their dependencies
// for example -- service depends on repo ----


// But where the object is created is not the deciding factor. What matters is how the service receives that object.

class CustomerService {
    constructor(incomingValue) {
        this.customerRepo = incomingValue;
    }
}

const service = new CustomerService(100);





// incomingValue ============ Parameter receiving the value passed to the constructor.





// import { CategoryRepository } from "./categories/category.repository.js";

// const repo = new CategoryRepository();

// // ===== test 1: path is built from returned ids =====
// const root = await repo.create({ name: "Electronics", parent_id: null });
// const phones = await repo.create({ name: "Phones", parent_id: root.id });
// const cases = await repo.create({ name: "Cases", parent_id: phones.id });
// console.log(root.path, phones.path, cases.path); // expect: 1  1.2  1.2.3

// // ===== test 2: rollback works (parent 9999 doesn't exist) =====
// try {
//     await repo.create({ name: "Ghost", parent_id: 9999 });
// } catch (err) {
//     console.log("failed as expected:", err.code); // expect: 23503
// }

// process.exit();







import { attributeValueService } from "./attributes/attributeValue.service.js";
import pool from "./db/db.js";

// try {
//     const result = await attributeValueService.create({
//         attribute_id: 999999,
//         value: "Red"
//     });

//     console.log("Created:", result);

// } catch (error) {
//     console.log("Error:", error.message);

// } finally {
//     await pool.end();
// }




const result = await attributeValueService.create({
    attribute_id: 1,
    value: "Red"
});

console.log(result);