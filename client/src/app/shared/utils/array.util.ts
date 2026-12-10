/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

/**
 * Finds the first index in `items` where `predicateFn(items[i])` evaluates to `true`
 * using binary search.
 *
 * Assumes `predicateFn` is monotonic across `items` (a contiguous `false` prefix
 * followed by a contiguous `true` suffix). Returns `items.length` when no element
 * satisfies the predicate.
 *
 * Complexity: O(log n).
 *
 * @param items Source array partitioned monotonically by `predicateFn`.
 * @param predicateFn Monotonic predicate returning `true` from the partition point onward.
 * @returns First index where `predicateFn` holds, or `items.length` if none matches.
 */
export function binarySearchIndex<T>(
  items: readonly T[],
  predicateFn: (item: T) => boolean,
): number {
  let low = 0;
  let high = items.length;

  while (low < high) {
    const mid = (low + high) >>> 1;
    if (predicateFn(items[mid])) {
      high = mid;
    } else {
      low = mid + 1;
    }
  }

  return low;
}

/**
 * Resolves the half-open index slice `[startIndex, endIndex)` containing all elements
 * whose extracted value falls within `[startValue, endValue]` (both inclusive) using
 * binary search on a sorted array.
 *
 * Returns `[0, 0]` when `items` is empty or `startValue` comes after `endValue` in
 * the comparator's ordering (`compareFn(startValue, endValue) > 0`).
 *
 * Complexity: O(log n).
 *
 * @param items Array sorted according to `compareFn`.
 * @param bounds Inclusive `[startValue, endValue]` pair ordered according to `compareFn`.
 * @param selectorFn Pure function extracting the comparison value from each item.
 * @param compareFn Three-way comparator matching the sort order of `items`.
 * @returns Half-open `[startIndex, endIndex)` bounds suitable for iteration or `.slice()`.
 */
export function binarySearchSlice<T, V>(
  items: readonly T[],
  bounds: readonly [startValue: V, endValue: V],
  selectorFn: (item: T) => V,
  compareFn: (a: V, b: V) => number,
): readonly [startIndex: number, endIndex: number] {
  const [startValue, endValue] = bounds;

  if (items.length === 0 || compareFn(startValue, endValue) > 0) {
    return [0, 0];
  }

  return [
    binarySearchIndex(items, (item) => compareFn(selectorFn(item), startValue) >= 0),
    binarySearchIndex(items, (item) => compareFn(selectorFn(item), endValue) > 0),
  ];
}
