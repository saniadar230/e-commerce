// one place for page/limit/offset math -- every service reuses this
export function getPagination(query) {
  const pageNo = Math.max(parseInt(query.pageNo, 10) || 1, 1);
  const pageSize = Math.min(
    Math.max(parseInt(query.pageSize, 10) || 10, 1),
    100
  );
  const offset = (pageNo - 1) * pageSize;
  return { pageNo, pageSize, limit: pageSize, offset };
}

export function buildMeta({ pageNo, pageSize, total }) {
  return {
    pageNo,
    pageSize,
    totalRecords: total,
    totalPages: Math.ceil(total / pageSize),
  };
}
