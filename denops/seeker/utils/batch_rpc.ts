/**
 * Batch RPC Operations
 *
 * Provides utilities for batching Neovim RPC calls to minimize round-trips
 * and improve performance. Uses denops batch.collect() under the hood.
 *
 * Performance benefits:
 * - Reduces RPC overhead by combining multiple calls
 * - Minimizes network/IPC latency
 * - Improves responsiveness of UI operations
 */

import type { Denops } from "jsr:@denops/std@^7.0.0";
import { batch } from "jsr:@denops/std@^7.0.0/batch";

/**
 * Result of a batched operation
 */
export interface BatchResult<T> {
  /** Whether the operation succeeded */
  success: boolean;
  /** The result value (if successful) */
  value?: T;
  /** Error message (if failed) */
  error?: string;
}

/**
 * Options for batch operations
 */
export interface BatchOptions {
  /** Whether to stop on first error (default: false) */
  stopOnError?: boolean;
  /** Timeout in milliseconds (default: no timeout) */
  timeout?: number;
}

/**
 * Executes multiple operations in a single batch
 *
 * This is a convenience wrapper around denops batch() that provides
 * type safety and error handling.
 *
 * @param denops - Denops instance
 * @param operations - Array of async operations to execute
 * @returns Array of results for each operation
 *
 * @example
 * const results = await executeBatch(denops, [
 *   async (d) => await d.call("nvim_get_option", "columns"),
 *   async (d) => await d.call("nvim_get_option", "lines"),
 *   async (d) => await d.call("getcwd"),
 * ]);
 */
export async function executeBatch<T>(
  denops: Denops,
  operations: Array<(denops: Denops) => Promise<T>>,
): Promise<T[]> {
  const results: T[] = [];

  await batch(denops, async (denops) => {
    for (const operation of operations) {
      const result = await operation(denops);
      results.push(result);
    }
  });

  return results;
}

/**
 * Batches multiple buffer operations
 *
 * Common use case: setting multiple buffer options or lines at once
 *
 * @param denops - Denops instance
 * @param bufferId - Buffer ID
 * @param operations - Operations to perform on the buffer
 *
 * @example
 * await batchBufferOperations(denops, bufferId, async (d, bufId) => {
 *   await d.call("nvim_buf_set_option", bufId, "modifiable", true);
 *   await d.call("nvim_buf_set_lines", bufId, 0, -1, false, lines);
 *   await d.call("nvim_buf_set_option", bufId, "modifiable", false);
 * });
 */
export async function batchBufferOperations(
  denops: Denops,
  bufferId: number,
  operations: (denops: Denops, bufferId: number) => Promise<void>,
): Promise<void> {
  await batch(denops, async (denops) => {
    await operations(denops, bufferId);
  });
}

/**
 * Batches multiple window operations
 *
 * Common use case: setting window config and cursor position together
 *
 * @param denops - Denops instance
 * @param windowId - Window ID
 * @param operations - Operations to perform on the window
 *
 * @example
 * await batchWindowOperations(denops, windowId, async (d, winId) => {
 *   await d.call("nvim_win_set_config", winId, { width: 80, height: 24 });
 *   await d.call("nvim_win_set_cursor", winId, [1, 0]);
 *   await d.call("nvim_win_set_option", winId, "cursorline", true);
 * });
 */
export async function batchWindowOperations(
  denops: Denops,
  windowId: number,
  operations: (denops: Denops, windowId: number) => Promise<void>,
): Promise<void> {
  await batch(denops, async (denops) => {
    await operations(denops, windowId);
  });
}

/**
 * Fetches multiple Neovim values in a single batch
 *
 * Optimizes multiple get operations into one RPC round-trip
 *
 * @param denops - Denops instance
 * @param calls - Array of [function, ...args] tuples
 * @returns Array of results corresponding to each call
 *
 * @example
 * const [columns, lines, cwd] = await batchGet(denops, [
 *   ["nvim_get_option", "columns"],
 *   ["nvim_get_option", "lines"],
 *   ["getcwd"],
 * ]);
 */
export async function batchGet<T = unknown>(
  denops: Denops,
  calls: Array<[string, ...unknown[]]>,
): Promise<T[]> {
  const results: T[] = [];

  await batch(denops, async (denops) => {
    for (const [fn, ...args] of calls) {
      const result = await denops.call(fn, ...args) as T;
      results.push(result);
    }
  });

  return results;
}

/**
 * Executes multiple set operations in a single batch
 *
 * Optimizes multiple set operations into one RPC round-trip
 *
 * @param denops - Denops instance
 * @param calls - Array of [function, ...args] tuples
 *
 * @example
 * await batchSet(denops, [
 *   ["nvim_set_option", "updatetime", 300],
 *   ["nvim_set_var", "seeker_debug", true],
 * ]);
 */
export async function batchSet(
  denops: Denops,
  calls: Array<[string, ...unknown[]]>,
): Promise<void> {
  await batch(denops, async (denops) => {
    for (const [fn, ...args] of calls) {
      await denops.call(fn, ...args);
    }
  });
}

/**
 * Gets editor dimensions (columns and lines) in a single batch
 *
 * @param denops - Denops instance
 * @returns Object with columns and lines
 */
export async function getEditorDimensions(
  denops: Denops,
): Promise<{ columns: number; lines: number }> {
  const [columns, lines] = await batchGet<number>(denops, [
    ["nvim_get_option", "columns"],
    ["nvim_get_option", "lines"],
  ]);

  return { columns, lines };
}

/**
 * Sets buffer content with options in a single batch
 *
 * Combines setting modifiable flag, content, and resetting flag
 *
 * @param denops - Denops instance
 * @param bufferId - Buffer ID
 * @param lines - Lines to set
 * @param modifiable - Whether to leave buffer modifiable (default: false)
 */
export async function setBatchBufferLines(
  denops: Denops,
  bufferId: number,
  lines: string[],
  modifiable = false,
): Promise<void> {
  await batch(denops, async (denops) => {
    // Make buffer modifiable
    await denops.call("nvim_buf_set_option", bufferId, "modifiable", true);

    // Set lines
    await denops.call("nvim_buf_set_lines", bufferId, 0, -1, false, lines);

    // Set final modifiable state
    await denops.call("nvim_buf_set_option", bufferId, "modifiable", modifiable);
  });
}

/**
 * Initializes a buffer with options in a single batch
 *
 * Sets common buffer options for picker buffers
 *
 * @param denops - Denops instance
 * @param bufferId - Buffer ID
 * @param options - Buffer options to set
 */
export async function initializePickerBuffer(
  denops: Denops,
  bufferId: number,
  options: {
    buftype?: string;
    buflisted?: boolean;
    bufhidden?: string;
    modifiable?: boolean;
    swapfile?: boolean;
  } = {},
): Promise<void> {
  const {
    buftype = "nofile",
    buflisted = false,
    bufhidden = "wipe",
    modifiable = true,
    swapfile = false,
  } = options;

  await batch(denops, async (denops) => {
    await denops.call("nvim_buf_set_option", bufferId, "buftype", buftype);
    await denops.call("nvim_buf_set_option", bufferId, "buflisted", buflisted);
    await denops.call("nvim_buf_set_option", bufferId, "bufhidden", bufhidden);
    await denops.call("nvim_buf_set_option", bufferId, "modifiable", modifiable);
    await denops.call("nvim_buf_set_option", bufferId, "swapfile", swapfile);
  });
}

/**
 * Configures window and cursor position in a single batch
 *
 * @param denops - Denops instance
 * @param windowId - Window ID
 * @param config - Window configuration options
 * @param cursorPosition - Optional cursor position [line, col]
 */
export async function configureWindow(
  denops: Denops,
  windowId: number,
  config: Record<string, unknown>,
  cursorPosition?: [number, number],
): Promise<void> {
  await batch(denops, async (denops) => {
    // Set window config
    await denops.call("nvim_win_set_config", windowId, config);

    // Set cursor position if provided
    if (cursorPosition) {
      await denops.call("nvim_win_set_cursor", windowId, cursorPosition);
    }
  });
}

/**
 * Checks multiple values in a single batch
 *
 * Useful for validation checks that need multiple API calls
 *
 * @param denops - Denops instance
 * @param checks - Array of check functions that return boolean
 * @returns Array of boolean results
 *
 * @example
 * const [bufValid, winValid] = await batchCheck(denops, [
 *   async (d) => await d.call("nvim_buf_is_valid", bufferId),
 *   async (d) => await d.call("nvim_win_is_valid", windowId),
 * ]);
 */
export async function batchCheck(
  denops: Denops,
  checks: Array<(denops: Denops) => Promise<boolean>>,
): Promise<boolean[]> {
  const results: boolean[] = [];

  await batch(denops, async (denops) => {
    for (const check of checks) {
      const result = await check(denops);
      results.push(result);
    }
  });

  return results;
}

/**
 * Safely executes batched operations with error handling
 *
 * Each operation is wrapped in try-catch, allowing others to succeed
 *
 * @param denops - Denops instance
 * @param operations - Array of operations to execute
 * @param options - Batch options
 * @returns Array of results (success/failure with values/errors)
 *
 * @example
 * const results = await safeBatch(denops, [
 *   async (d) => await d.call("nvim_get_option", "nonexistent"),
 *   async (d) => await d.call("nvim_get_option", "columns"),
 * ]);
 * // results[0].success === false, results[1].success === true
 */
export async function safeBatch<T>(
  denops: Denops,
  operations: Array<(denops: Denops) => Promise<T>>,
  options: BatchOptions = {},
): Promise<Array<BatchResult<T>>> {
  const { stopOnError = false } = options;
  const results: Array<BatchResult<T>> = [];

  await batch(denops, async (denops) => {
    for (const operation of operations) {
      try {
        const value = await operation(denops);
        results.push({ success: true, value });
      } catch (error) {
        const errorMessage = error instanceof Error
          ? error.message
          : String(error);
        results.push({ success: false, error: errorMessage });

        if (stopOnError) {
          break;
        }
      }
    }
  });

  return results;
}

/**
 * Collects multiple async operations and executes them as batch
 *
 * This is a helper that lets you build up operations and execute them later
 *
 * @example
 * const batcher = createBatcher<number>(denops);
 * batcher.add(async (d) => await d.call("nvim_get_option", "columns"));
 * batcher.add(async (d) => await d.call("nvim_get_option", "lines"));
 * const [columns, lines] = await batcher.execute();
 */
export function createBatcher<T>(denops: Denops) {
  const operations: Array<(denops: Denops) => Promise<T>> = [];

  return {
    /**
     * Adds an operation to the batch
     */
    add(operation: (denops: Denops) => Promise<T>): void {
      operations.push(operation);
    },

    /**
     * Executes all batched operations
     */
    async execute(): Promise<T[]> {
      return await executeBatch(denops, operations);
    },

    /**
     * Clears all pending operations
     */
    clear(): void {
      operations.length = 0;
    },

    /**
     * Gets the number of pending operations
     */
    size(): number {
      return operations.length;
    },
  };
}
