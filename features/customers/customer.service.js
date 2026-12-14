import {
  NotFoundError,
  ConflictError,
  ValidationError,
} from "../../helperFunctions/apiError.js";
import { getPagination, buildMeta } from "../../common/pagination.js";
import CustomerRepository from "./customer.repository.js";

// customerRepo ========== right side paramter is just the incoming value -- loose coupling
// don't need to create the instance directly into the constructor
export class CustomerService {
  constructor(customerRepo) {
    this.customerRepo = customerRepo;
  }

  async getAllCustomers(query) {
    // page / limit / offset math lives in one place
    const { pageNo, pageSize, limit, offset } = getPagination(query);
    const { search = "", sortBy = "asc" } = query;

    const { data, total } = await this.customerRepo.findAll({
      limit,
      offset,
      search,
      sortBy,
    });

    const meta = buildMeta({ pageNo, pageSize, total });

    // an empty result on page 1 is fine; only reject pages past the end
    if (total > 0 && pageNo > meta.totalPages)
      throw new ValidationError(
        `Page number cannot be greater than total number of pages: ${meta.totalPages}`
      );

    return { data, meta };
  }

  async getCustomerById(id) {
    const customer = await this.customerRepo.findById(id);
    if (!customer)
      throw new NotFoundError(`Customer with Id:${id} does not exist`);
    return customer;
  }

  // async createCustomer(customerData) {
  //   const existing = await this.customerRepo.findByEmail(
  //     customerData.email
  //   );
  //   if (existing)
  //     throw new ConflictError("Customer with this email already exists");

  //   return this.customerRepo.create(customerData);
  // }

  async updateCustomer(id, updateData) {
    const customer = await this.customerRepo.patch(id, updateData, true);
    if (!customer)
      throw new NotFoundError(`Customer with Id:${id} does not exist`);
    return customer;
  }

  async deleteCustomer(id) {
    const customer = await this.customerRepo.delete(id);
    if (!customer)
      throw new NotFoundError(`Customer with ID:${id} does not exist`);
  }
}

// DI == dependency injecttion -- loose coupling(easier to maintain the application)
const customerRepositoryIns = new CustomerRepository();
const customerServiceIns = new CustomerService(customerRepositoryIns);
export default customerServiceIns;
