/** Remove undefined fields without flattening Firestore transforms, dates or timestamps. */
export function cleanUndefined<T>(value: T): T {
  if (Array.isArray(value)) return value.map(cleanUndefined).filter(item => item !== undefined) as T;
  if (value && typeof value === "object") {
    const prototype = Object.getPrototypeOf(value);
    if (prototype === Object.prototype || prototype === null) {
      return Object.fromEntries(Object.entries(value)
        .filter(([, entry]) => entry !== undefined)
        .map(([key, entry]) => [key, cleanUndefined(entry)])) as T;
    }
  }
  return value;
}
