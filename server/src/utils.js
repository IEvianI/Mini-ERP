// Express 4 ne transmet pas les rejets des handlers async au middleware
// d'erreur : ce wrapper s'en charge.
export const asyncHandler = (fn) => (req, res, next) => fn(req, res, next).catch(next);

// Code Postgres d'une violation de contrainte UNIQUE
export const UNIQUE_VIOLATION = '23505';

export function isUniqueViolation(err) {
  return err.code === UNIQUE_VIOLATION || String(err.message).includes('duplicate key');
}
