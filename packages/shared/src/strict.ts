import { z } from "zod";

type AnySchema = z.ZodType;

function strictShape(shape: Record<string, AnySchema>) {
  const next: Record<string, AnySchema> = {};
  for (const [key, value] of Object.entries(shape)) {
    next[key] = toStrictSchema(value);
  }
  return next;
}

function toStrictAny(schema: AnySchema): AnySchema {
  if (schema instanceof z.ZodObject) {
    return z.strictObject(
      strictShape(schema.shape as Record<string, AnySchema>),
    );
  }
  if (schema instanceof z.ZodArray) {
    return z.array(toStrictAny(schema.element as AnySchema));
  }
  if (schema instanceof z.ZodNullable) {
    return toStrictAny(schema.unwrap() as AnySchema).nullable();
  }
  if (schema instanceof z.ZodOptional) {
    return toStrictAny(schema.unwrap() as AnySchema).optional();
  }
  if (schema instanceof z.ZodCatch) {
    return toStrictAny(schema.unwrap() as AnySchema);
  }
  if (schema instanceof z.ZodDiscriminatedUnion) {
    const options = (schema.options as AnySchema[]).map(toStrictAny);
    return z.discriminatedUnion(
      schema.def.discriminator,
      options as unknown as [z.ZodObject, ...z.ZodObject[]],
    );
  }
  if (schema instanceof z.ZodUnion) {
    const options = (schema.options as AnySchema[]).map(toStrictAny);
    return z.union(options as unknown as [AnySchema, ...AnySchema[]]);
  }
  return schema;
}

export function toStrictSchema<T extends AnySchema>(
  schema: T,
): z.ZodType<z.output<T>> {
  return toStrictAny(schema) as z.ZodType<z.output<T>>;
}
