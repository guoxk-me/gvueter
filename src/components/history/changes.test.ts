import { expect, test } from 'vite-plus/test';
import { changedFields, lineChanges } from './changes';

test('compare structured snapshots by key while retaining false, 0 and array order', () => {
  const before = { nested: { a: true, b: [1, 2] }, zero: 0, missing: null, list: ['a', 'b'] };
  const after = { nested: { b: [1, 2], a: true }, zero: '0', added: false, list: ['b', 'a'] };
  expect(changedFields(before, after)).toEqual(['zero', 'missing', 'list', 'added']);
  expect(changedFields(before, after, true)).toEqual(['zero', 'list']);
});
test('line changes preserve repeated lines, additions, deletions and trailing newlines', () => {
  const lines = lineChanges('a\nb\na\n', 'a\nnew\nb\n');
  expect(lines?.filter((row) => row.mark !== '+').map((row) => row.text)).toEqual([
    'a',
    'b',
    'a',
    '',
  ]);
  expect(lines?.filter((row) => row.mark !== '-').map((row) => row.text)).toEqual([
    'a',
    'new',
    'b',
    '',
  ]);
  expect(lines?.filter((row) => row.mark !== ' ')).toHaveLength(2);
  expect(lineChanges('a\n'.repeat(400), 'b\n'.repeat(400))).toBeNull();
});
