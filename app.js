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
import authRoutes from "./features/auth/auth.routes.js";
import categoryRouter from "./features/categories/category.routes.js";
import productRouter from "./features/products/product.routes.js";
import attributeRoutes from "./attributes/attribute.routes.js";
import attributeValueRoutes from "./attributes/attributeValue.routes.js";
import variantRoutes from "./features/variant/variant.routes.js";
import { stripeWebhookRoutes } from "./features/payments/payment.routes.js";
import regionRoutes from "./regions/region.routes.js";
import promotionRoutes from "./promotions/promotion.routes.js";
import campaignRoutes from "./campaigns/campaign.routes.js";
import errorTranslators from "./errors/translators/index.js";
import { paymentRoutes } from "./features/payments/payment.routes.js";
import { AppError } from "./helperFunctions/apiError.js";

import cookieParser from "cookie-parser";

const app = express();

app.use(cors({ origin: "http://localhost:5173" }));

app.use(
  "/webhooks",
  express.raw({ type: "application/json" }),
  stripeWebhookRoutes
);

app.use(
  express.json({
    limit: "100kb",
  })
);

app.use(cookieParser());

app.use(cors({ origin: "http://localhost:5173", credentials: true }));

app.use("/auth", authRoutes);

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
app.use("/payments", paymentRoutes);

app.use((req, res) => {
  return res.status(404).send("Page Not Found");
});

const runErrorTranslators = (err) => {
  if (err instanceof AppError) return err;

  for (const translator of errorTranslators) {
    const error = translator(err);
    if (error) return error;
  }

  return err;
};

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
