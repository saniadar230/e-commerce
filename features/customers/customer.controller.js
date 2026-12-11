import { successResponse } from "../../helperFunctions/apiResponse.js";
import { removeResponseFields } from "../../helperFunctions/helperFunctions.js";
import customerServiceIns from "./customer.service.js";



// customerService = new CustomerService() -========== directly passing into the contructor casuing tight coupling
// Constructor injection: receive the dependency instead of creating it.
class CustomerController {
  constructor(customerService) {
    this.customerService = customerService;
  }

  // arrow functions keep `this` when the router passes them as callbacks
  getAllCustomers = async (req, res) => {
    const { data, meta } = await this.customerService.getAllCustomers(req.query);

    return successResponse(
      res,
      removeResponseFields(data),
      200,
      "Customers were retrieved successfully!",
      meta
    );
  };

  getCustomerById = async (req, res) => {
    const customer = await this.customerService.getCustomerById(req.params.id);

    return successResponse(
      res,
      removeResponseFields([customer])[0],
      200,
      "Customer was retrieved successfully!"
    );
  };

  // createCustomer = async (req, res) => {
  //   const { name, email, delivery_address } = req.body;

  //   const customer = await this.customerService.createCustomer({
  //     name,
  //     email,
  //     delivery_address,
  //   });

  //   return successResponse(
  //     res,
  //     removeResponseFields([customer])[0],
  //     201,
  //     "Customer was created successfully!"
  //   );
  // };

  updateCustomer = async (req, res) => {
    const { name, delivery_address } = req.body;

    // only fields that were sent
    const updateData = {};
    if (name) updateData.name = name;
    if (delivery_address) updateData.delivery_address = delivery_address;

    const customer = await this.customerService.updateCustomer(
      req.params.id,
      updateData
    );

    return successResponse(
      res,
      removeResponseFields([customer])[0],
      200,
      "Customer was updated successfully!"
    );
  };

  deleteCustomer = async (req, res) => {
    await this.customerService.deleteCustomer(req.params.id);

    return successResponse(res, {}, 204, "Customer was deleted successfully!");
  };
}

const customerController = new CustomerController(customerServiceIns);
export default customerController;