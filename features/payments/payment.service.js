import PaymentRepository from "./payment.repository.js";
import { getPagination, buildMeta } from "../../common/pagination.js"; // adjust path

class PaymentService {
  constructor(paymentRepository = new PaymentRepository()) {
    this.paymentRepository = paymentRepository;
  }

  handleStripeWebhook = async (req, res) => {
    checkout.session.expired
  }

}

export default PaymentService;
