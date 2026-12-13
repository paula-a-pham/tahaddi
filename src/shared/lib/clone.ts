/** A deep copy of plain data (objects, arrays, strings, numbers). */
export const clone = <T>(value: T): T => structuredClone(value)
