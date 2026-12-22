import {
  computed,
  onScopeDispose,
  provide,
  shallowRef,
  type InjectionKey,
  type CSSProperties,
  type Ref,
} from 'vue';
import type { DataTableColumn } from './types';

export const observeRowActions: InjectionKey<(group: HTMLElement) => () => void> =
  Symbol('rowActions');

const SYSTEM_COLUMN_WIDTHS = { select: 48, detail: 68, index: 52 } as const;
const DEFAULT_COLUMN_WIDTH = 160;

interface FixedColumnSource<T> {
  readonly leaves: readonly DataTableColumn<T>[];
  readonly selectable: boolean;
  readonly hasDetails: boolean;
  readonly showIndex?: boolean;
  readonly hasCustomWidths?: boolean;
  readonly hasPinnedColumns?: boolean;
}

interface ColumnPlacement {
  style: CSSProperties;
  edge?: 'left' | 'right';
}

// AI modified: sticky offsets, widths and edges are derived once per layout change instead of once per cell.
export function useFixedColumns<T>(
  source: FixedColumnSource<T>,
  viewportWidth: Readonly<Ref<number>>,
) {
  // AI modified: measure the unwrapped buttons, never the cell that their width influences.
  const measurements = new Map<Element, { columnId: string; width: number }>();
  const actionMinimums = shallowRef(new Map<string, number>());
  let frame = 0;
  // AI modified: apply one measurement batch outside observer delivery to avoid a resize loop.
  function scheduleWidths() {
    if (frame) return;
    frame = requestAnimationFrame(() => {
      frame = 0;
      const widths = new Map<string, number>();
      for (const { columnId, width } of measurements.values())
        widths.set(columnId, Math.max(widths.get(columnId) ?? 0, width));
      const previous = actionMinimums.value;
      if (
        previous.size !== widths.size ||
        [...widths].some(([id, width]) => previous.get(id) !== width)
      )
        actionMinimums.value = widths;
    });
  }
  const observer =
    typeof ResizeObserver === 'undefined'
      ? undefined
      : new ResizeObserver((entries) => {
          for (const { target, contentRect } of entries) {
            const cell = target.closest<HTMLElement>('td[data-column]');
            const columnId = cell?.dataset.column;
            if (!cell || !columnId || !contentRect.width) {
              measurements.delete(target);
              continue;
            }
            const style = getComputedStyle(cell);
            const width = Math.ceil(
              contentRect.width +
                Number.parseFloat(style.paddingLeft) +
                Number.parseFloat(style.paddingRight) +
                Number.parseFloat(style.borderLeftWidth) +
                Number.parseFloat(style.borderRightWidth),
            );
            measurements.set(target, { columnId, width });
          }
          scheduleWidths();
        });
  provide(observeRowActions, (group) => {
    observer?.observe(group);
    return () => {
      observer?.unobserve(group);
      if (measurements.delete(group)) scheduleWidths();
    };
  });
  onScopeDispose(() => {
    observer?.disconnect();
    cancelAnimationFrame(frame);
    measurements.clear();
  });
  // Apply the same minimum to colgroup, both sticky offsets and the scrollable width.
  const layoutColumns = computed(() =>
    source.leaves.map((column) => {
      const minimum = actionMinimums.value.get(column.id);
      return minimum && minimum > (column.width ?? 0) ? { ...column, width: minimum } : column;
    }),
  );
  const hasLeftFixed = computed(() =>
    layoutColumns.value.some((column) => column.fixed === 'left'),
  );
  const hasMobileLeftFixed = computed(() =>
    layoutColumns.value.some((column) => column.fixed === 'left' && column.fixedOnMobile),
  );
  const leadingWidths = computed(() => {
    const select = source.selectable ? SYSTEM_COLUMN_WIDTHS.select : 0;
    const detail = source.hasDetails ? SYSTEM_COLUMN_WIDTHS.detail : 0;
    const index = source.showIndex ? SYSTEM_COLUMN_WIDTHS.index : 0;
    return {
      selectLeft: 0,
      detailLeft: select,
      indexLeft: select + detail,
      total: select + detail + index,
    };
  });
  const leadingPinnedWidth = computed(() => (hasLeftFixed.value ? leadingWidths.value.total : 0));
  const mobileLeadingWidth = computed(() =>
    hasMobileLeftFixed.value ? leadingWidths.value.total : 0,
  );
  function leadingCellStyle(offset: number, width: number): CSSProperties {
    return {
      width: `${width}px`,
      ...(hasLeftFixed.value ? { left: `${offset}px`, '--table-mobile-left': `${offset}px` } : {}),
    };
  }
  // AI modified: keyboard scrolling must reserve pinned columns, including reverse Tab on narrow screens.
  const pinnedWidths = computed(() => {
    const widths = {
      left: leadingPinnedWidth.value,
      mobileLeft: mobileLeadingWidth.value,
      right: 0,
    };
    for (const column of layoutColumns.value) {
      if (column.fixed === 'left') {
        widths.left += column.width ?? 0;
        if (column.fixedOnMobile) widths.mobileLeft += column.width ?? 0;
      } else if (column.fixed === 'right') widths.right += column.width ?? 0;
    }
    return widths;
  });
  const rawTableWidth = computed(() =>
    source.hasCustomWidths ||
    source.hasPinnedColumns ||
    layoutColumns.value.every((column) => column.width)
      ? layoutColumns.value.reduce(
          (sum, column) => sum + (column.width ?? DEFAULT_COLUMN_WIDTH),
          leadingWidths.value.total,
        )
      : undefined,
  );
  // AI modified: distribute surplus viewport width only to unpinned business columns so system and sticky columns keep exact declared pixel widths from first render.
  const effectiveColumnWidths = computed(() => {
    const map = new Map<string, number>();
    if (rawTableWidth.value === undefined) return map;
    const unpinned = layoutColumns.value.filter((column) => !column.fixed);
    const surplus =
      !source.hasCustomWidths && unpinned.length > 0 && viewportWidth.value > rawTableWidth.value
        ? viewportWidth.value - rawTableWidth.value
        : 0;
    const share = surplus > 0 ? Math.floor(surplus / unpinned.length) : 0;
    const remainder = surplus > 0 ? surplus - share * unpinned.length : 0;
    const lastUnpinnedId = unpinned.at(-1)?.id;
    for (const column of layoutColumns.value) {
      const base = column.width ?? DEFAULT_COLUMN_WIDTH;
      const extra = !column.fixed ? share + (column.id === lastUnpinnedId ? remainder : 0) : 0;
      map.set(column.id, base + extra);
    }
    return map;
  });
  const tableWidth = computed(() => {
    if (rawTableWidth.value === undefined) return undefined;
    let total = leadingWidths.value.total;
    for (const column of layoutColumns.value)
      total += effectiveColumnWidths.value.get(column.id) ?? column.width ?? DEFAULT_COLUMN_WIDTH;
    return total;
  });
  const placements = computed(() => {
    const leaves = layoutColumns.value;
    const rightOffsets = new Map<string, number>();
    let right = 0;
    for (let index = leaves.length - 1; index >= 0; index--) {
      const column = leaves[index]!;
      if (column.fixed !== 'right') continue;
      rightOffsets.set(column.id, right);
      right += column.width ?? 0;
    }
    let lastLeftId = '';
    for (const column of leaves) if (column.fixed === 'left') lastLeftId = column.id;
    const firstRightId = leaves.find((column) => column.fixed === 'right')?.id ?? '';
    let left = leadingPinnedWidth.value;
    let mobileLeft = mobileLeadingWidth.value;
    const map = new Map<string, ColumnPlacement>();
    for (const column of leaves) {
      const width = effectiveColumnWidths.value.get(column.id) ?? column.width;
      const style: CSSProperties = {
        textAlign: column.align,
        width: width ? `${width}px` : undefined,
      };
      let edge: ColumnPlacement['edge'];
      if (column.fixed === 'left') {
        style.left = `${left}px`;
        if (column.fixedOnMobile) {
          style['--table-mobile-left'] = `${mobileLeft}px`;
          mobileLeft += column.width ?? 0;
        }
        left += column.width ?? 0;
        if (column.id === lastLeftId) edge = 'left';
      } else if (column.fixed === 'right') {
        style.right = `${rightOffsets.get(column.id) ?? 0}px`;
        if (column.id === firstRightId) edge = 'right';
      }
      map.set(column.id, { style, edge });
    }
    return map;
  });
  function columnStyle(column: DataTableColumn<T>): CSSProperties | undefined {
    return placements.value.get(column.id)?.style;
  }
  function fixedEdge(column: DataTableColumn<T>) {
    return placements.value.get(column.id)?.edge;
  }
  function columnWidth(column: DataTableColumn<T>) {
    return effectiveColumnWidths.value.get(column.id) ?? column.width ?? DEFAULT_COLUMN_WIDTH;
  }
  return {
    actionMinimums,
    hasLeftFixed,
    hasMobileLeftFixed,
    leadingWidths,
    leadingCellStyle,
    pinnedWidths,
    tableWidth,
    columnStyle,
    columnWidth,
    fixedEdge,
  };
}
