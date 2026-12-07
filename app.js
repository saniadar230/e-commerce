import express from "express";
import customerRouter from "./features/customers/customer.routes.js";
import cartRouter, { adminCartRouter } from "./features/cart/cart.routes.js";
import { customerOrderRouter } from "./features/orders/order.routes.js";
import cors from "cors";
import dotenv from "dotenv";
dotenv.config();
import {
  NotFoundError,
  ConflictError,
  ValidationError,
} from "./helperFunctions/apiError.js";
import categoryRouter from "./categories/category.routes.js";
import productRouter from "./features/products/product.routes.js";
import attributeRoutes from "./attributes/attribute.routes.js";
import attributeValueRoutes from "./attributes/attributeValue.routes.js";
import variantRoutes from "./features/variant/variant.routes.js";
import { stripeWebhookRoutes } from "./features/payments/payment.routes.js";
import regionRoutes from "./regions/region.routes.js";
import promotionRoutes from "./promotions/promotion.routes.js";
import campaignRoutes from "./campaigns/campaign.routes.js";
import errorTranslators from "./errors/translators/index.js"
const app = express();

app.use(cors({ origin: "http://localhost:5173" }));

app.use(
  "/webhooks",
  express.raw({ type: "application/json" }),
  stripeWebhookRoutes,
);


app.use(
  express.json({
    limit: "100kb",
  }),
);

// Customer Routes
app.use("/customers", customerRouter);
app.use("/carts", adminCartRouter);
app.use("/carts", cartRouter);

app.use("/orders", customerOrderRouter);

// Category Routes
app.use("/categories", categoryRouter);
app.use("/products", productRouter);
app.use("/attributes", attributeRoutes);
app.use("/variants", variantRoutes);

app.use("/attribute-values", attributeValueRoutes);
app.use("/regions", regionRoutes);
app.use("/promotions", promotionRoutes);
app.use("/campaigns", campaignRoutes);
app.use((req, res) => {
  return res.status(404).send("Page Not Found");
});

// ===== postgres errors -> our own errors =====
const mapDbError = (err) => {
  console.log("Original error:", err);
  console.log("Error code:", err.code);
  console.log("Error detail:", err.detail);
  switch (err.code) {
    // unique violation (duplicate value)
    case "23505":
      return new ConflictError("A record with this value already exists");

    // foreign key violation: two different cases
    case "23503":
      // DELETE case: other rows still point to this one
      if (err.detail?.includes("still referenced")) {
        return new ConflictError(
          "Cannot delete: this record is used by other records",
        );
      }
      // INSERT / UPDATE case: the parent row doesn't exist
      return new NotFoundError("A related record does not exist");

    // CHECK constraint (negative price or stock)
    case "23514":
      return new ValidationError("Value breaks a database rule", []);

    // invalid input syntax (text where a number or uuid is expected)
    case "22P02":
      return new ValidationError("Invalid value in request", []);
    // number too big for the column
    case "22003":
      return new ValidationError("Number is out of range", []);

    default:
      return err;
  }
};

const runErrorTranslators = (err) => {
    if (err instanceof AppError) return err;


  for (const translator of errorTranslators) {
    const error = translator(err);
    if (error) return error;
  }

  return err;
}

app.use((err, req, res, next) => {
  // if the response already started, express must handle it
  if (res.headersSent) return next(err);

  err = runErrorTranslators(err);

  if (!err.isOperational) console.error(err);

  return res.status(err.statusCode || 500).json({
    success: false,
    message: err.message || "Internal Server Error",
    errors: err.errors || [],
  });
});

app.listen(process.env.PORT, () => {
  console.log(`Server is listening on PORT: ${process.env.PORT}`);
});
