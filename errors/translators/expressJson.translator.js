import { ValidationError } from "../../helperFunctions/apiError.js";

export function expressJsonErrorTranslator(err) {
  if (err.type) {
    switch (err.type) {
      case "entity.parse.failed":
        return new ValidationError("Request body is not valid JSON", []);
      default:
        return;
    }
  }
}
