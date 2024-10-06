export function createEnumFromFormSchema<T extends Record<string, unknown>>(
  obj: T,
): { [K in keyof T]: K } {
  return Object.keys(obj).reduce(
    (acc, key) => {
      acc[key as keyof T] = key as keyof T;
      return acc;
    },
    {} as { [K in keyof T]: K },
  );
}
