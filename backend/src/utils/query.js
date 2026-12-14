// Helpers for list endpoints. Sort columns come only from whitelists defined
// in controllers, so user input is never interpolated into SQL directly.

/**
 * Builds a WHERE clause from optional filters.
 * Text filters use case-insensitive partial matching; exact filters use `=`.
 */
function buildFilters(filters) {
  const clauses = [];
  const params = [];

  for (const { column, value, exact = false } of filters) {
    if (typeof value !== 'string' || !value.trim()) continue;
    const trimmed = value.trim();
    params.push(exact ? trimmed : `%${trimmed}%`);
    clauses.push(
      exact ? `${column} = $${params.length}` : `${column} ILIKE $${params.length}`
    );
  }

  return {
    where: clauses.length ? `WHERE ${clauses.join(' AND ')}` : '',
    params,
  };
}

/**
 * Builds an ORDER BY clause from a whitelist of sortable keys.
 * Unknown keys fall back to `defaultKey`; order defaults to ascending.
 */
function buildOrderBy(sortBy, order, allowed, defaultKey) {
  const key = typeof sortBy === 'string' && Object.prototype.hasOwnProperty.call(allowed, sortBy)
    ? sortBy
    : defaultKey;
  const direction = String(order || '').toLowerCase() === 'desc' ? 'DESC' : 'ASC';
  return `ORDER BY ${allowed[key]} ${direction}`;
}

module.exports = { buildFilters, buildOrderBy };
