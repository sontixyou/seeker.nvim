/**
 * Virtual Scrolling Implementation
 *
 * Efficiently renders large result sets by only displaying visible items:
 * - Viewport management (20-50 visible items)
 * - Scroll position tracking
 * - Dynamic content rendering
 * - Performance optimization for 50k+ items
 */

import type { FileItem, SearchResult } from "../types/index.ts";
import { renderFileItems, renderSearchResults } from "./renderer.ts";
import type { RenderOptions } from "./renderer.ts";

/**
 * Virtual scroller configuration
 */
export interface VirtualScrollerConfig {
  /** Number of visible lines in viewport */
  viewportSize: number;
  /** Buffer size above viewport (for smooth scrolling) */
  bufferAbove?: number;
  /** Buffer size below viewport (for smooth scrolling) */
  bufferBelow?: number;
}

/**
 * Virtual scroller state
 */
export interface VirtualScrollerState {
  /** Total number of items */
  totalItems: number;
  /** Current scroll offset (first visible item index) */
  scrollOffset: number;
  /** Currently selected item index */
  selectedIndex: number;
  /** Viewport size */
  viewportSize: number;
}

/**
 * Viewport slice result
 */
export interface ViewportSlice<T> {
  /** Items in the viewport */
  items: T[];
  /** Start index in full list */
  startIndex: number;
  /** End index in full list (exclusive) */
  endIndex: number;
  /** Selected index relative to viewport (0-based) */
  relativeSelectedIndex: number;
}

/**
 * Virtual Scroller class
 *
 * Manages efficient rendering of large item lists
 */
export class VirtualScroller<T extends FileItem | SearchResult> {
  private items: T[] = [];
  private state: VirtualScrollerState;
  private config: VirtualScrollerConfig;

  constructor(config: VirtualScrollerConfig) {
    this.config = {
      bufferAbove: config.bufferAbove || 5,
      bufferBelow: config.bufferBelow || 5,
      ...config,
    };

    this.state = {
      totalItems: 0,
      scrollOffset: 0,
      selectedIndex: 0,
      viewportSize: config.viewportSize,
    };
  }

  /**
   * Sets the items to display
   */
  setItems(items: T[]): void {
    this.items = items;
    this.state.totalItems = items.length;

    // Reset selection if out of bounds
    if (this.state.selectedIndex >= items.length) {
      this.state.selectedIndex = Math.max(0, items.length - 1);
    }

    // Ensure scroll position is valid
    this.ensureValidScrollPosition();
  }

  /**
   * Gets current items
   */
  getItems(): T[] {
    return this.items;
  }

  /**
   * Gets total item count
   */
  getTotalItems(): number {
    return this.state.totalItems;
  }

  /**
   * Gets selected item index
   */
  getSelectedIndex(): number {
    return this.state.selectedIndex;
  }

  /**
   * Gets selected item
   */
  getSelectedItem(): T | undefined {
    return this.items[this.state.selectedIndex];
  }

  /**
   * Moves selection down
   *
   * @param count - Number of items to move (default: 1)
   */
  selectNext(count = 1): void {
    const newIndex = Math.min(
      this.state.selectedIndex + count,
      this.state.totalItems - 1,
    );

    if (newIndex !== this.state.selectedIndex) {
      this.state.selectedIndex = newIndex;
      this.ensureSelectedVisible();
    }
  }

  /**
   * Moves selection up
   *
   * @param count - Number of items to move (default: 1)
   */
  selectPrevious(count = 1): void {
    const newIndex = Math.max(this.state.selectedIndex - count, 0);

    if (newIndex !== this.state.selectedIndex) {
      this.state.selectedIndex = newIndex;
      this.ensureSelectedVisible();
    }
  }

  /**
   * Sets selected index directly
   *
   * @param index - Index to select
   */
  setSelectedIndex(index: number): void {
    if (index >= 0 && index < this.state.totalItems) {
      this.state.selectedIndex = index;
      this.ensureSelectedVisible();
    }
  }

  /**
   * Scrolls down by one page
   */
  scrollPageDown(): void {
    const pageSize = this.state.viewportSize;
    this.selectNext(pageSize);
  }

  /**
   * Scrolls up by one page
   */
  scrollPageUp(): void {
    const pageSize = this.state.viewportSize;
    this.selectPrevious(pageSize);
  }

  /**
   * Jumps to top
   */
  jumpToTop(): void {
    this.setSelectedIndex(0);
  }

  /**
   * Jumps to bottom
   */
  jumpToBottom(): void {
    this.setSelectedIndex(this.state.totalItems - 1);
  }

  /**
   * Gets viewport slice of items
   *
   * @returns ViewportSlice containing visible items and metadata
   */
  getViewportSlice(): ViewportSlice<T> {
    if (this.items.length === 0) {
      return {
        items: [],
        startIndex: 0,
        endIndex: 0,
        relativeSelectedIndex: 0,
      };
    }

    const { bufferAbove, bufferBelow } = this.config;
    const { scrollOffset, viewportSize } = this.state;

    // Calculate actual slice boundaries with buffer
    const startIndex = Math.max(0, scrollOffset - (bufferAbove || 0));
    const endIndex = Math.min(
      this.items.length,
      scrollOffset + viewportSize + (bufferBelow || 0),
    );

    // Get items slice
    const items = this.items.slice(startIndex, endIndex);

    // Calculate relative selected index
    const relativeSelectedIndex = this.state.selectedIndex - startIndex;

    return {
      items,
      startIndex,
      endIndex,
      relativeSelectedIndex,
    };
  }

  /**
   * Renders viewport to lines
   *
   * @param options - Render options
   * @returns Array of rendered lines
   */
  renderViewport(options: RenderOptions = {}): string[] {
    const viewport = this.getViewportSlice();

    if (viewport.items.length === 0) {
      return [];
    }

    // Determine if items are FileItems or SearchResults
    const firstItem = viewport.items[0];
    const isSearchResult = "lineNumber" in firstItem && "lineText" in firstItem;

    // Render appropriate type
    if (isSearchResult) {
      return renderSearchResults(
        viewport.items as SearchResult[],
        {
          ...options,
          selectedIndex: viewport.relativeSelectedIndex,
        },
      );
    } else {
      return renderFileItems(
        viewport.items as FileItem[],
        {
          ...options,
          selectedIndex: viewport.relativeSelectedIndex,
        },
      );
    }
  }

  /**
   * Gets current state
   */
  getState(): VirtualScrollerState {
    return { ...this.state };
  }

  /**
   * Gets scroll info for status display
   */
  getScrollInfo(): {
    current: number;
    total: number;
    percentage: number;
  } {
    const total = this.state.totalItems;
    const current = this.state.selectedIndex + 1; // 1-based for display
    const percentage = total > 0
      ? Math.floor((current / total) * 100)
      : 0;

    return { current, total, percentage };
  }

  /**
   * Ensures selected item is visible in viewport
   */
  private ensureSelectedVisible(): void {
    const { selectedIndex, scrollOffset, viewportSize } = this.state;

    // If selected is above viewport, scroll up
    if (selectedIndex < scrollOffset) {
      this.state.scrollOffset = selectedIndex;
    }

    // If selected is below viewport, scroll down
    else if (selectedIndex >= scrollOffset + viewportSize) {
      this.state.scrollOffset = selectedIndex - viewportSize + 1;
    }

    this.ensureValidScrollPosition();
  }

  /**
   * Ensures scroll position is within valid bounds
   */
  private ensureValidScrollPosition(): void {
    const maxScroll = Math.max(0, this.state.totalItems - this.state.viewportSize);
    this.state.scrollOffset = Math.max(0, Math.min(this.state.scrollOffset, maxScroll));
  }

  /**
   * Resizes viewport
   *
   * @param newSize - New viewport size
   */
  resize(newSize: number): void {
    this.state.viewportSize = newSize;
    this.config.viewportSize = newSize;
    this.ensureSelectedVisible();
  }

  /**
   * Checks if an index is in viewport
   *
   * @param index - Item index
   * @returns true if index is in viewport
   */
  isInViewport(index: number): boolean {
    const { scrollOffset, viewportSize } = this.state;
    return index >= scrollOffset && index < scrollOffset + viewportSize;
  }

  /**
   * Gets viewport bounds
   */
  getViewportBounds(): { start: number; end: number } {
    return {
      start: this.state.scrollOffset,
      end: this.state.scrollOffset + this.state.viewportSize,
    };
  }
}

/**
 * Creates a virtual scroller with default configuration
 *
 * @param viewportSize - Size of viewport
 * @returns VirtualScroller instance
 */
export function createVirtualScroller<T extends FileItem | SearchResult>(
  viewportSize: number,
): VirtualScroller<T> {
  return new VirtualScroller<T>({
    viewportSize,
    bufferAbove: 5,
    bufferBelow: 5,
  });
}

/**
 * Calculates optimal viewport size based on window height
 *
 * @param windowHeight - Total window height
 * @param reservedLines - Lines reserved for header/footer (default: 2)
 * @returns Optimal viewport size
 */
export function calculateViewportSize(
  windowHeight: number,
  reservedLines = 2,
): number {
  // Reserve lines for UI elements (prompt, status)
  const availableLines = windowHeight - reservedLines;

  // Minimum 5 lines, maximum window height
  return Math.max(5, Math.min(availableLines, windowHeight));
}
