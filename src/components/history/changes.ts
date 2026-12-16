export interface Revision {
  id: string;
  label: string;
  fields: Record<string, unknown>;
}
function same(left: unknown, right: unknown): boolean {
  if (left === right) return true;
  if (!left || !right || typeof left !== 'object' || typeof right !== 'object') return false;
  if (Array.isArray(left) || Array.isArray(right))
    return (
      Array.isArray(left) &&
      Array.isArray(right) &&
      left.length === right.length &&
      left.every((entry, index) => same(entry, right[index]))
    );
  const fields = Object.keys(left);
  return (
    fields.length === Object.keys(right).length &&
    fields.every(
      (key) => Object.hasOwn(right, key) && same(Reflect.get(left, key), Reflect.get(right, key)),
    )
  );
}

// AI modified: partial audit payloads cannot prove that an omitted field was removed.
export function changedFields(
  before: Revision['fields'],
  after: Revision['fields'],
  partial = false,
) {
  return [...new Set([...Object.keys(before), ...Object.keys(after)])].filter((key) => {
    if (!Object.hasOwn(before, key) || !Object.hasOwn(after, key)) return !partial;
    return !same(before[key], after[key]);
  });
}

export function lineChanges(before: string, after: string) {
  const left = before.split(/\r?\n/);
  const right = after.split(/\r?\n/);
  // AI modified: bound LCS memory and DOM size for large pasted documents.
  if (left.length + right.length > 800 || left.length * right.length > 100000) return null;
  const lengths = Array.from({ length: left.length + 1 }, () => new Uint16Array(right.length + 1));
  for (let i = left.length - 1; i >= 0; i--)
    for (let j = right.length - 1; j >= 0; j--)
      lengths[i]![j] =
        left[i] === right[j]
          ? 1 + lengths[i + 1]![j + 1]!
          : Math.max(lengths[i + 1]![j]!, lengths[i]![j + 1]!);
  const lines: { mark: '+' | '-' | ' '; text: string }[] = [];
  let i = 0,
    j = 0;
  while (i < left.length || j < right.length) {
    if (i < left.length && j < right.length && left[i] === right[j]) {
      lines.push({ mark: ' ', text: left[i++]! });
      j++;
    } else if (
      j === right.length ||
      (i < left.length && lengths[i + 1]![j]! >= lengths[i]![j + 1]!)
    )
      lines.push({ mark: '-', text: left[i++]! });
    else lines.push({ mark: '+', text: right[j++]! });
  }
  return lines;
}
