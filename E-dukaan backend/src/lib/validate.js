const { z } = require('zod');
const { isValidObjectId } = require('mongoose');
const ApiError = require('./apiError');

/**
 * Checks req.params, req.query and req.body against zod schemas.
 * Handlers read the parsed result from req.valid.
 */
const validate = (schemas) => (req, res, next) => {
  req.valid = {};
  for (const [part, schema] of Object.entries(schemas)) {
    const result = schema.safeParse(req[part] ?? {});
    if (!result.success) {
      const details = result.error.issues.map((issue) => ({
        field: issue.path.join('.'),
        message: issue.message,
      }));
      throw ApiError.badRequest(details[0].message, details);
    }
    req.valid[part] = result.data;
  }
  next();
};

const objectId = z.string().refine((value) => isValidObjectId(value) && value.length === 24, 'Invalid id');
const idParams = z.object({ id: objectId });

const pagination = z.object({
  page: z.coerce.number().int().min(1).catch(1),
  limit: z.coerce.number().int().min(1).max(100).catch(20),
});

const paginate = async (model, filter, { page, limit, sort, select, populate }) => {
  const query = model.find(filter).sort(sort).skip((page - 1) * limit).limit(limit);
  if (select) query.select(select);
  if (populate) query.populate(populate);
  const [items, total] = await Promise.all([query.lean(), model.countDocuments(filter)]);
  return { items, total, page, pages: Math.ceil(total / limit) };
};

const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

module.exports = { validate, objectId, idParams, pagination, paginate, escapeRegex };
