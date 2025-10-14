/**
 * Debouncing Utility
 *
 * Provides debouncing functionality to delay function execution until
 * after a specified delay has passed since the last invocation.
 */

/**
 * Debouncer class
 *
 * Delays execution of a function until after a specified delay has elapsed
 * since the last time it was invoked. Useful for rate-limiting user input
 * and reducing unnecessary function calls.
 *
 * Example:
 * ```typescript
 * const debouncer = new Debouncer();
 * debouncer.debounce(() => console.log("Called!"), 300);
 * // Function will be called 300ms after last invocation
 * ```
 */
export class Debouncer {
  private timeoutId: number | null = null;

  /**
   * Debounces a function call
   *
   * If called multiple times within the delay period, only the last call
   * will be executed after the delay.
   *
   * @param fn - The function to execute
   * @param delay - Delay in milliseconds
   */
  debounce(fn: () => void, delay: number): void {
    // Cancel any pending execution
    if (this.timeoutId !== null) {
      clearTimeout(this.timeoutId);
    }

    // Schedule new execution
    this.timeoutId = setTimeout(() => {
      fn();
      this.timeoutId = null;
    }, delay);
  }

  /**
   * Cancels any pending debounced function execution
   */
  cancel(): void {
    if (this.timeoutId !== null) {
      clearTimeout(this.timeoutId);
      this.timeoutId = null;
    }
  }

  /**
   * Checks if there is a pending debounced function
   */
  isPending(): boolean {
    return this.timeoutId !== null;
  }
}

/**
 * Creates a debounced version of a function
 *
 * Returns a new function that, when called, will delay the execution
 * of the original function until after the specified delay.
 *
 * Example:
 * ```typescript
 * const debouncedSearch = debounce((query: string) => {
 *   console.log("Searching:", query);
 * }, 300);
 *
 * debouncedSearch("a");   // Will not execute immediately
 * debouncedSearch("ab");  // Cancels previous, schedules new
 * debouncedSearch("abc"); // Cancels previous, schedules new
 * // After 300ms: "Searching: abc" is printed
 * ```
 *
 * @param fn - The function to debounce
 * @param delay - Delay in milliseconds
 * @returns Debounced function with cancel() method
 */
export function debounce<T extends (...args: unknown[]) => void>(
  fn: T,
  delay: number,
): T & { cancel: () => void } {
  let timeoutId: number | null = null;

  const debounced = ((...args: unknown[]) => {
    if (timeoutId !== null) {
      clearTimeout(timeoutId);
    }

    timeoutId = setTimeout(() => {
      fn(...args);
      timeoutId = null;
    }, delay);
  }) as T & { cancel: () => void };

  debounced.cancel = () => {
    if (timeoutId !== null) {
      clearTimeout(timeoutId);
      timeoutId = null;
    }
  };

  return debounced;
}

/**
 * Creates a throttled version of a function
 *
 * Unlike debouncing, throttling ensures the function is called at most
 * once per specified interval, regardless of how many times it's invoked.
 *
 * Example:
 * ```typescript
 * const throttledScroll = throttle(() => {
 *   console.log("Scroll event");
 * }, 100);
 *
 * // Even if called 100 times in 1 second,
 * // it will only execute ~10 times (once per 100ms)
 * ```
 *
 * @param fn - The function to throttle
 * @param interval - Minimum interval between executions in milliseconds
 * @returns Throttled function
 */
export function throttle<T extends (...args: unknown[]) => void>(
  fn: T,
  interval: number,
): T {
  let lastCall = 0;

  return ((...args: unknown[]) => {
    const now = Date.now();
    if (now - lastCall >= interval) {
      lastCall = now;
      fn(...args);
    }
  }) as T;
}

/**
 * Delays execution for a specified time
 *
 * Utility function for creating delays in async code.
 *
 * Example:
 * ```typescript
 * async function example() {
 *   console.log("Before");
 *   await delay(1000);
 *   console.log("After 1 second");
 * }
 * ```
 *
 * @param ms - Delay in milliseconds
 */
export function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Creates a rate-limited queue
 *
 * Ensures that queued functions are executed with a minimum delay
 * between each execution.
 *
 * Example:
 * ```typescript
 * const queue = new RateLimitedQueue(100); // 100ms between executions
 * queue.enqueue(() => console.log("First"));
 * queue.enqueue(() => console.log("Second"));
 * queue.enqueue(() => console.log("Third"));
 * // Executes: "First" (immediately), "Second" (+100ms), "Third" (+200ms)
 * ```
 */
export class RateLimitedQueue {
  private queue: Array<() => void> = [];
  private processing = false;
  private interval: number;

  constructor(interval: number) {
    this.interval = interval;
  }

  /**
   * Adds a function to the queue
   */
  enqueue(fn: () => void): void {
    this.queue.push(fn);
    if (!this.processing) {
      this.process();
    }
  }

  /**
   * Processes the queue
   */
  private async process(): Promise<void> {
    if (this.queue.length === 0) {
      this.processing = false;
      return;
    }

    this.processing = true;
    const fn = this.queue.shift();

    if (fn) {
      fn();
      await delay(this.interval);
    }

    // Process next item
    this.process();
  }

  /**
   * Clears the queue
   */
  clear(): void {
    this.queue = [];
  }

  /**
   * Returns the number of queued items
   */
  size(): number {
    return this.queue.length;
  }
}
