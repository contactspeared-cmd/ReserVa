import { ZodError } from 'zod';

export function validateBody(schema) {
  return async (req, res, next) => {
    try {
      req.body = await schema.parseAsync(req.body);
      next();
    } catch (err) {
      if (err instanceof ZodError) {
        const errors = err.errors.map((e) => ({
          field: e.path.join('.'),
          message: e.message,
        }));
        res.status(400).json({
          success: false,
          message: errors[0]?.message || 'Validation failed',
          errors,
        });
        return;
      }
      next(err);
    }
  };
}

export function validateQuery(schema) {
  return async (req, res, next) => {
    try {
      req.query = await schema.parseAsync(req.query);
      next();
    } catch (err) {
      if (err instanceof ZodError) {
        const errors = err.errors.map((e) => ({
          field: e.path.join('.'),
          message: e.message,
        }));
        res.status(400).json({
          success: false,
          message: errors[0]?.message || 'Query validation failed',
          errors,
        });
        return;
      }
      next(err);
    }
  };
}

export function parsePositiveIntId(raw) {
  const str = String(raw ?? '').trim();
  if (!/^\d+$/.test(str)) {
    return null;
  }
  const id = Number(str);
  if (!Number.isSafeInteger(id) || id <= 0) {
    return null;
  }
  return id;
}
