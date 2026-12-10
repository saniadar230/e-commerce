import {
  ConflictError,
  NotFoundError,
  ValidationError,
} from "../../helperFunctions/apiError.js";

export function postgresErrorTranslator(err) {
  if (err.code && /^[0-9A-Z]{5}$/.test(err.code)) {
    switch (err.code) {
      case "23505":
        return new ConflictError("A record with this value already exists");

      // foreign key violation: two different cases
      case "23503":
        // DELETE case: other rows still point to this one
        if (err.detail?.includes("still referenced")) {
          return new ConflictError(
            "Cannot delete: this record is used by other records"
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
        return;
    }
  }
  return;
}
