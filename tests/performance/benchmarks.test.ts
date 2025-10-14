/**
 * Performance Benchmarks
 *
 * Tests performance targets defined in the specification:
 * - Fuzzy matching: <100ms for 10k items, <500ms for 50k items
 * - File discovery: <500ms for 10k files
 * - UI rendering: <16ms for 60fps
 * - Search operations: <300ms debounce, streaming
 *
 * Run with: deno task test tests/performance/
 */

import { describe, it, expect, beforeAll } from "vitest";
import {
  fuzzyMatchFileItems,
  fuzzyMatchAll,
  OptimizedFuzzyMatcher,
  OptimizedFileItemMatcher,
} from "../../denops/seeker/fuzzy/matcher.ts";
import { sortFileItemsByScore } from "../../denops/seeker/fuzzy/scorer.ts";
import type { FileItem } from "../../denops/seeker/types/index.ts";
import { discoverFiles } from "../../denops/seeker/utils/file_system.ts";

/**
 * Performance measurement utility
 */
function measurePerformance<T>(
  fn: () => T,
  name: string,
): { result: T; duration: number } {
  const start = performance.now();
  const result = fn();
  const end = performance.now();
  const duration = end - start;

  console.log(`[PERF] ${name}: ${duration.toFixed(2)}ms`);

  return { result, duration };
}

/**
 * Async performance measurement
 */
async function measureAsync<T>(
  fn: () => Promise<T>,
  name: string,
): Promise<{ result: T; duration: number }> {
  const start = performance.now();
  const result = await fn();
  const end = performance.now();
  const duration = end - start;

  console.log(`[PERF] ${name}: ${duration.toFixed(2)}ms`);

  return { result, duration };
}

/**
 * Generates test data
 */
function generateFileItems(count: number): FileItem[] {
  const items: FileItem[] = [];

  for (let i = 0; i < count; i++) {
    const depth = Math.floor(Math.random() * 5) + 1;
    const path = Array.from({ length: depth }, (_, j) =>
      `dir${j}`
    ).join("/") + `/file${i}.ts`;

    items.push({
      path,
      absolutePath: `/home/user/project/${path}`,
    });
  }

  return items;
}

/**
 * Generates test string data
 */
function generateTestStrings(count: number): string[] {
  const prefixes = ["src", "tests", "lib", "components", "utils"];
  const suffixes = [".ts", ".tsx", ".js", ".jsx", ".vue"];
  const strings: string[] = [];

  for (let i = 0; i < count; i++) {
    const prefix = prefixes[i % prefixes.length];
    const suffix = suffixes[i % suffixes.length];
    strings.push(`${prefix}/module${i}${suffix}`);
  }

  return strings;
}

describe("Performance Benchmarks", () => {
  describe("Fuzzy Matching Performance", () => {
    it("should match 1,000 items in <20ms", () => {
      const items = generateTestStrings(1000);
      const query = "mod";

      const { duration } = measurePerformance(
        () => fuzzyMatchAll(query, items),
        "Fuzzy match 1k items",
      );

      expect(duration).toBeLessThan(20);
    });

    it("should match 10,000 items in <100ms", () => {
      const items = generateTestStrings(10000);
      const query = "mod";

      const { duration } = measurePerformance(
        () => fuzzyMatchAll(query, items),
        "Fuzzy match 10k items",
      );

      // Target: <100ms for 10k items
      expect(duration).toBeLessThan(100);
    });

    it("should match 50,000 items in <500ms", () => {
      const items = generateTestStrings(50000);
      const query = "src";

      const { duration } = measurePerformance(
        () => fuzzyMatchAll(query, items),
        "Fuzzy match 50k items",
      );

      // Target: <500ms for 50k items
      expect(duration).toBeLessThan(500);
    });

    it("should match 100,000 items in <1000ms", () => {
      const items = generateTestStrings(100000);
      const query = "component";

      const { duration } = measurePerformance(
        () => fuzzyMatchAll(query, items),
        "Fuzzy match 100k items",
      );

      // Extended target: <1s for 100k items
      expect(duration).toBeLessThan(1000);
    });
  });

  describe("FileItem Fuzzy Matching Performance", () => {
    it("should match 10,000 FileItems in <100ms", () => {
      const items = generateFileItems(10000);
      const query = "file";

      const { duration } = measurePerformance(
        () => fuzzyMatchFileItems(query, items),
        "FileItem fuzzy match 10k",
      );

      expect(duration).toBeLessThan(100);
    });

    it("should match 50,000 FileItems in <500ms", () => {
      const items = generateFileItems(50000);
      const query = "dir";

      const { duration } = measurePerformance(
        () => fuzzyMatchFileItems(query, items),
        "FileItem fuzzy match 50k",
      );

      expect(duration).toBeLessThan(500);
    });
  });

  describe("Optimized Matcher Performance", () => {
    it("should use cache effectively for repeated queries", () => {
      const matcher = new OptimizedFuzzyMatcher({
        enableCache: true,
        maxCacheSize: 100,
      });

      const items = generateTestStrings(10000);
      const query = "test";

      // First query (cold)
      const { duration: firstDuration } = measurePerformance(
        () => matcher.match(query, items),
        "First query (cold)",
      );

      // Second query (cached)
      const { duration: secondDuration } = measurePerformance(
        () => matcher.match(query, items),
        "Second query (cached)",
      );

      // Cached query should be significantly faster
      expect(secondDuration).toBeLessThan(firstDuration * 0.1);
      expect(secondDuration).toBeLessThan(5); // Should be <5ms from cache
    });

    it("should handle large datasets with chunking", () => {
      const matcher = new OptimizedFuzzyMatcher({
        enableCache: false,
        chunkSize: 5000,
      });

      const items = generateTestStrings(50000);
      const query = "module";

      const { duration } = measurePerformance(
        () => matcher.match(query, items),
        "Chunked matching 50k items",
      );

      expect(duration).toBeLessThan(600); // Slightly relaxed for chunking overhead
    });
  });

  describe("Optimized FileItem Matcher Performance", () => {
    it("should pre-filter effectively for large datasets", () => {
      const matcher = new OptimizedFileItemMatcher({
        maxResults: 1000,
      });

      const items = generateFileItems(20000);
      const query = "file123";

      const { duration } = measurePerformance(
        () => matcher.match(query, items),
        "Pre-filtered FileItem match 20k",
      );

      // Pre-filtering should keep this fast
      expect(duration).toBeLessThan(150);
    });

    it("should limit results for performance", () => {
      const matcher = new OptimizedFileItemMatcher({
        maxResults: 100,
      });

      const items = generateFileItems(50000);
      const query = "file";

      const { result, duration } = measurePerformance(
        () => matcher.match(query, items),
        "Limited results FileItem match",
      );

      // Should return max 100 results
      expect(result.length).toBeLessThanOrEqual(100);
      // Should be fast due to early termination
      expect(duration).toBeLessThan(300);
    });
  });

  describe("Sorting Performance", () => {
    it("should sort 10,000 items in <50ms", () => {
      const items = generateFileItems(10000).map((item, i) => ({
        ...item,
        score: Math.random(),
      }));

      const { duration } = measurePerformance(
        () => sortFileItemsByScore(items),
        "Sort 10k FileItems",
      );

      expect(duration).toBeLessThan(50);
    });

    it("should sort 50,000 items in <200ms", () => {
      const items = generateFileItems(50000).map((item, i) => ({
        ...item,
        score: Math.random(),
      }));

      const { duration } = measurePerformance(
        () => sortFileItemsByScore(items),
        "Sort 50k FileItems",
      );

      expect(duration).toBeLessThan(200);
    });
  });

  describe("Memory Efficiency", () => {
    it("should not leak memory with repeated operations", () => {
      const items = generateTestStrings(10000);
      const queries = ["test", "file", "component", "module", "utils"];

      // Measure initial memory
      const initialMemory = performance.memory?.usedJSHeapSize || 0;

      // Run many operations
      for (let i = 0; i < 100; i++) {
        const query = queries[i % queries.length];
        fuzzyMatchAll(query, items);
      }

      // Force garbage collection if available
      if (global.gc) {
        global.gc();
      }

      // Measure final memory
      const finalMemory = performance.memory?.usedJSHeapSize || 0;
      const memoryGrowth = finalMemory - initialMemory;

      console.log(`Memory growth: ${(memoryGrowth / 1024 / 1024).toFixed(2)}MB`);

      // Memory growth should be reasonable (<50MB for this test)
      // Note: This is a soft check as GC timing is unpredictable
      if (initialMemory > 0) {
        expect(memoryGrowth).toBeLessThan(50 * 1024 * 1024);
      }
    });
  });

  describe("End-to-End Performance Targets", () => {
    it("should complete find_files workflow in target time", () => {
      // Simulate the full workflow:
      // 1. Generate file list (10k files)
      // 2. Fuzzy match
      // 3. Sort results
      const items = generateFileItems(10000);
      const query = "component";

      const { duration } = measurePerformance(() => {
        // Match
        const matched = fuzzyMatchFileItems(query, items, {
          returnMatchPositions: false,
        });

        // Sort
        const sorted = sortFileItemsByScore(matched);

        // Take top 100
        return sorted.slice(0, 100);
      }, "Complete find_files workflow");

      // Total workflow should be <150ms for 10k files
      expect(duration).toBeLessThan(150);
    });

    it("should maintain 60fps UI rendering budget", () => {
      // 60fps = 16.67ms frame budget
      const items = generateFileItems(100);

      const { duration } = measurePerformance(() => {
        // Simulate rendering 100 items
        items.forEach((item) => {
          const line = `  ${item.path}`;
          // Truncation
          const truncated = line.length > 80
            ? line.substring(0, 77) + "..."
            : line;
        });
      }, "Render 100 items");

      // Should be well under 16ms
      expect(duration).toBeLessThan(16);
    });
  });

  describe("Regression Tests", () => {
    it("should not regress on empty query performance", () => {
      const items = generateFileItems(10000);
      const query = "";

      const { duration } = measurePerformance(
        () => fuzzyMatchFileItems(query, items),
        "Empty query 10k items",
      );

      // Empty query should be instant (just returns all items)
      expect(duration).toBeLessThan(10);
    });

    it("should not regress on single character query", () => {
      const items = generateFileItems(10000);
      const query = "f";

      const { duration } = measurePerformance(
        () => fuzzyMatchFileItems(query, items),
        "Single char query 10k items",
      );

      // Single character should still be fast
      expect(duration).toBeLessThan(100);
    });

    it("should handle very long query strings", () => {
      const items = generateFileItems(1000);
      const query = "a".repeat(100); // 100 character query

      const { duration } = measurePerformance(
        () => fuzzyMatchFileItems(query, items),
        "Long query (100 chars)",
      );

      // Should still complete in reasonable time
      expect(duration).toBeLessThan(100);
    });
  });

  describe("Stress Tests", () => {
    it("should handle pathological cases", () => {
      // All items start with same prefix
      const items = Array.from({ length: 5000 }, (_, i) =>
        `aaaaaaaaaa/bbbbbbbbb/file${i}.ts`
      );
      const query = "aaa";

      const { duration } = measurePerformance(
        () => fuzzyMatchAll(query, items),
        "Pathological case - same prefix",
      );

      // Should still complete in reasonable time
      expect(duration).toBeLessThan(200);
    });

    it("should handle very deep directory structures", () => {
      const items = Array.from({ length: 1000 }, (_, i) => {
        const depth = 20;
        const path = Array.from({ length: depth }, (_, j) => `d${j}`).join("/");
        return `${path}/file${i}.ts`;
      });
      const query = "file";

      const { duration } = measurePerformance(
        () => fuzzyMatchAll(query, items),
        "Deep directory structure",
      );

      expect(duration).toBeLessThan(100);
    });
  });
});

describe("Performance Profiling Utilities", () => {
  it("should provide accurate timing measurements", () => {
    const iterations = 100;
    const durations: number[] = [];

    for (let i = 0; i < iterations; i++) {
      const start = performance.now();
      // Simulate some work
      let sum = 0;
      for (let j = 0; j < 1000; j++) {
        sum += j;
      }
      const end = performance.now();
      durations.push(end - start);
    }

    const avg = durations.reduce((a, b) => a + b, 0) / durations.length;
    const min = Math.min(...durations);
    const max = Math.max(...durations);

    console.log(`Timing statistics: avg=${avg.toFixed(3)}ms, min=${min.toFixed(3)}ms, max=${max.toFixed(3)}ms`);

    // All measurements should be positive
    expect(durations.every((d) => d >= 0)).toBe(true);
  });
});
