import AppError from "./AppError.js";

export function parse(schema, data) {
  const result = schema.safeParse(data ?? {});
  if (!result.success) throw new AppError(result.error.issues[0].message, 400);
  return result.data;
}
