export function successResponse(
  res,
  data,
  statusCode = 200,
  message,
  pagination = undefined,
  meta = undefined
) {
  return res.status(statusCode).json({
    success: true,
    message,
    data,
    pagination,
    meta,
  });
}
