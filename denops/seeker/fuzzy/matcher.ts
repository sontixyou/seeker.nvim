/**
 * Fuzzy Matching Implementation
 *
 * Provides fuzzy matching functionality using the fast-fuzzy library.
 * Implements scoring and ranking based on match quality.
 */

import { search, Searcher } from "npm:fast-fuzzy@^1.12.0";
import type { FileItem, FuzzyMatchResult, SearchResult } from "../types/index.ts";

/**
 * Options for fuzzy matching
 */
export interface FuzzyMatchOptions {
  /** Case sensitive matching (default: false) */
  caseSensitive?: boolean;
  /** Return positions of matched characters (default: false) */
  returnMatchPositions?: boolean;
  /** Threshold score (0-1, default: 0) */
  threshold?: number;
}

/**
 * Performs fuzzy matching on a single string
 *
 * @param query - The search query
 * @param target - The target string to match against
 * @param options - Matching options
 * @returns Match result with score and positions, or null if no match
 */
export function fuzzyMatch(
  query: string,
  target: string,
  options: FuzzyMatchOptions = {},
): FuzzyMatchResult | null {
  if (!query || query.length === 0) {
    // Empty query matches everything with score 0
    return { score: 0, positions: [] };
  }

  if (!target || target.length === 0) {
    // Empty target doesn't match
    return null;
  }

  const normalizedQuery = options.caseSensitive ? query : query.toLowerCase();
  const normalizedTarget = options.caseSensitive ? target : target.toLowerCase();

  // Check if all characters in query exist in target (in order)
  let targetIndex = 0;
  const positions: number[] = [];

  for (let i = 0; i < normalizedQuery.length; i++) {
    const char = normalizedQuery[i];
    let found = false;

    while (targetIndex < normalizedTarget.length) {
      if (normalizedTarget[targetIndex] === char) {
        positions.push(targetIndex);
        targetIndex++;
        found = true;
        break;
      }
      targetIndex++;
    }

    if (!found) {
      // Character not found in target
      return null;
    }
  }

  // Calculate score based on:
  // 1. Ratio of matched characters to target length (shorter is better)
  // 2. Consecutiveness of matches
  // 3. Position of first match (earlier is better)
  const score = calculateScore(positions, target.length);

  if (options.threshold && score < options.threshold) {
    return null;
  }

  return {
    score,
    positions: options.returnMatchPositions ? positions : [],
  };
}

/**
 * Calculates match score based on positions
 *
 * Score factors:
 * - Consecutiveness: Higher score for consecutive character matches
 * - Position: Higher score for matches earlier in the string
 * - Match density: Higher score for shorter total match span
 */
function calculateScore(positions: number[], targetLength: number): number {
  if (positions.length === 0) {
    return 0;
  }

  let score = 0;

  // Base score: inverse of target length (shorter strings score higher)
  score += 1 / (targetLength + 1);

  // Consecutiveness bonus
  let consecutiveCount = 1;
  for (let i = 1; i < positions.length; i++) {
    if (positions[i] === positions[i - 1] + 1) {
      consecutiveCount++;
      score += 0.1 * consecutiveCount; // Exponential bonus for consecutive matches
    } else {
      consecutiveCount = 1;
    }
  }

  // Early position bonus
  const firstMatchPosition = positions[0];
  score += (targetLength - firstMatchPosition) / targetLength;

  // Match density bonus (smaller span is better)
  const matchSpan = positions[positions.length - 1] - positions[0] + 1;
  score += 1 / (matchSpan + 1);

  // Word boundary bonus (check if match starts at word boundary)
  if (firstMatchPosition === 0) {
    score += 0.5; // Start of string
  }

  return score;
}

/**
 * Fuzzy matches a query against multiple items
 *
 * Uses fast-fuzzy library for efficient matching and sorting
 *
 * @param query - The search query
 * @param items - Array of strings to match against
 * @param options - Matching options
 * @returns Sorted array of matched strings (best matches first)
 */
export function fuzzyMatchAll(
  query: string,
  items: string[],
  options: FuzzyMatchOptions = {},
): string[] {
  if (!query || query.length === 0) {
    // Empty query returns all items
    return items;
  }

  if (!items || items.length === 0) {
    return [];
  }

  // Use fast-fuzzy for efficient matching
  const results = search(query, items, {
    ignoreCase: !options.caseSensitive,
    threshold: options.threshold || 0,
  });

  return results;
}

/**
 * Fuzzy matches FileItems
 *
 * @param query - The search query
 * @param items - Array of FileItems
 * @param options - Matching options
 * @returns Sorted array of FileItems with scores
 */
export function fuzzyMatchFileItems(
  query: string,
  items: FileItem[],
  options: FuzzyMatchOptions = {},
): FileItem[] {
  if (!query || query.length === 0) {
    // Empty query returns all items with score 0
    return items.map((item) => ({ ...item, score: 0 }));
  }

  if (!items || items.length === 0) {
    return [];
  }

  // Match against file paths
  const paths = items.map((item) => item.path);
  const searcher = new Searcher(paths, {
    ignoreCase: !options.caseSensitive,
    threshold: options.threshold || 0,
    returnMatchData: true,
  });

  const results = searcher.search(query);

  // Map results back to FileItems with scores
  // deno-lint-ignore no-explicit-any
  return results.map((result: any) => {
    const item = items[result.item as number];
    return {
      ...item,
      score: result.score,
      positions: options.returnMatchPositions
        ? (result.match?.index !== undefined ? [result.match.index] : [])
        : undefined,
    };
  });
}

/**
 * Fuzzy matches SearchResults
 *
 * @param query - The search query
 * @param results - Array of SearchResults
 * @param options - Matching options
 * @returns Sorted array of SearchResults with scores
 */
export function fuzzyMatchSearchResults(
  query: string,
  results: SearchResult[],
  options: FuzzyMatchOptions = {},
): SearchResult[] {
  if (!query || query.length === 0) {
    // Empty query returns all results
    return results.map((result) => ({ ...result, score: 0 }));
  }

  if (!results || results.length === 0) {
    return [];
  }

  // Match against combined path and line text
  const searchStrings = results.map(
    (result) => `${result.path}:${result.lineNumber} ${result.lineText}`,
  );

  const searcher = new Searcher(searchStrings, {
    ignoreCase: !options.caseSensitive,
    threshold: options.threshold || 0,
    returnMatchData: true,
  });

  const searchResults = searcher.search(query);

  // Map results back to SearchResults with scores
  // deno-lint-ignore no-explicit-any
  return searchResults.map((result: any) => {
    const item = results[result.item as number];
    return {
      ...item,
      score: result.score,
    };
  });
}

/**
 * Performance-optimized fuzzy matching for large datasets
 *
 * Implements optimizations:
 * - Early termination for poor matches
 * - Chunk processing for very large datasets (>10k items)
 * - Result caching with LRU eviction
 * - Threshold-based filtering for faster processing
 * - Progressive result limiting
 */
export class OptimizedFuzzyMatcher {
  private cache: Map<string, string[]> = new Map();
  private readonly maxCacheSize: number;
  private readonly enableCache: boolean;
  private readonly chunkSize: number;
  private readonly earlyTerminationThreshold: number;

  constructor(options: {
    maxCacheSize?: number;
    enableCache?: boolean;
    chunkSize?: number;
    earlyTerminationThreshold?: number;
  } = {}) {
    this.maxCacheSize = options.maxCacheSize || 100;
    this.enableCache = options.enableCache !== false;
    this.chunkSize = options.chunkSize || 5000;
    this.earlyTerminationThreshold = options.earlyTerminationThreshold || 0.1;
  }

  /**
   * Matches query against items with optimizations
   *
   * For large datasets (>10k items), uses chunk processing to avoid blocking
   */
  match(
    query: string,
    items: string[],
    options: FuzzyMatchOptions = {},
  ): string[] {
    if (!query || query.length === 0) {
      return items;
    }

    // Check cache
    const cacheKey = `${query}:${items.length}`;
    if (this.enableCache && this.cache.has(cacheKey)) {
      return this.cache.get(cacheKey)!;
    }

    let results: string[];

    // For large datasets, process in chunks
    if (items.length > this.chunkSize) {
      results = this.matchInChunks(query, items, options);
    } else {
      // Standard matching for smaller datasets
      results = fuzzyMatchAll(query, items, options);
    }

    // Limit results for performance (top 1000 matches)
    if (results.length > 1000) {
      results = results.slice(0, 1000);
    }

    // Cache results
    if (this.enableCache) {
      this.addToCache(cacheKey, results);
    }

    return results;
  }

  /**
   * Matches items in chunks for large datasets
   *
   * Processes items in chunks to avoid blocking and allows for early termination
   */
  private matchInChunks(
    query: string,
    items: string[],
    options: FuzzyMatchOptions,
  ): string[] {
    const allResults: Array<{ item: string; score: number }> = [];
    const threshold = options.threshold || this.earlyTerminationThreshold;

    // Process in chunks
    for (let i = 0; i < items.length; i += this.chunkSize) {
      const chunk = items.slice(i, Math.min(i + this.chunkSize, items.length));
      const chunkResults = search(query, chunk, {
        ignoreCase: !options.caseSensitive,
        threshold,
        returnMatchData: true,
      });

      // Add chunk results with scores
      // deno-lint-ignore no-explicit-any
      for (const result of chunkResults as any[]) {
        allResults.push({
          item: typeof result === "string" ? result : result.item || result,
          score: typeof result === "object" && "score" in result
            ? result.score
            : 1,
        });
      }

      // Early termination if we have enough high-quality results
      if (allResults.length > 1000) {
        break;
      }
    }

    // Sort by score and return items
    return allResults
      .sort((a, b) => b.score - a.score)
      .map((result) => result.item);
  }

  /**
   * Adds an item to cache with LRU eviction
   */
  private addToCache(key: string, value: string[]): void {
    if (this.cache.size >= this.maxCacheSize) {
      // Remove oldest entry (first key in Map)
      const firstKey = this.cache.keys().next().value;
      if (firstKey !== undefined) {
        this.cache.delete(firstKey);
      }
    }
    this.cache.set(key, value);
  }

  /**
   * Clears the match cache
   */
  clearCache(): void {
    this.cache.clear();
  }

  /**
   * Gets cache statistics
   */
  getCacheStats(): { size: number; maxSize: number; hitRate: number } {
    return {
      size: this.cache.size,
      maxSize: this.maxCacheSize,
      hitRate: 0, // Would need hit tracking for accurate rate
    };
  }
}

/**
 * Optimized fuzzy matcher for FileItems with large datasets
 *
 * Specialized optimization for file item matching with additional features:
 * - Pre-filtering based on query length
 * - Path component matching priority
 * - Memory-efficient processing
 */
export class OptimizedFileItemMatcher {
  private readonly maxResults: number;
  private readonly minQueryLength: number;

  constructor(options: {
    maxResults?: number;
    minQueryLength?: number;
  } = {}) {
    this.maxResults = options.maxResults || 1000;
    this.minQueryLength = options.minQueryLength || 1;
  }

  /**
   * Optimized matching for FileItems
   *
   * Implements fast path for short queries and efficient processing for large datasets
   */
  match(
    query: string,
    items: FileItem[],
    options: FuzzyMatchOptions = {},
  ): FileItem[] {
    // Empty query returns all items (limited)
    if (!query || query.length < this.minQueryLength) {
      return items.slice(0, this.maxResults).map((item) => ({
        ...item,
        score: 0,
      }));
    }

    if (!items || items.length === 0) {
      return [];
    }

    // Quick pre-filter: check if query characters exist at all
    if (query.length > 2 && items.length > 5000) {
      items = this.preFilter(query, items, options.caseSensitive || false);
    }

    // Match against file paths
    const paths = items.map((item) => item.path);
    const searcher = new Searcher(paths, {
      ignoreCase: !options.caseSensitive,
      threshold: options.threshold || 0,
      returnMatchData: true,
    });

    const results = searcher.search(query);

    // Limit results for performance
    const limitedResults = results.slice(0, this.maxResults);

    // Map results back to FileItems with scores
    // deno-lint-ignore no-explicit-any
    return limitedResults.map((result: any) => {
      const item = items[result.item as number];
      return {
        ...item,
        score: result.score || 1,
        positions: options.returnMatchPositions
          ? (result.match?.index !== undefined ? [result.match.index] : [])
          : undefined,
      };
    });
  }

  /**
   * Pre-filters items to only those containing query characters
   *
   * Fast first-pass filter that reduces the search space
   */
  private preFilter(
    query: string,
    items: FileItem[],
    caseSensitive: boolean,
  ): FileItem[] {
    const normalizedQuery = caseSensitive ? query : query.toLowerCase();
    const queryChars = new Set(normalizedQuery);

    return items.filter((item) => {
      const target = caseSensitive ? item.path : item.path.toLowerCase();
      // Check if all query characters exist in target
      for (const char of queryChars) {
        if (!target.includes(char)) {
          return false;
        }
      }
      return true;
    });
  }
}

/**
 * Creates an optimized matcher instance for common use cases
 *
 * @param type - Type of matcher to create
 * @returns Configured matcher instance
 */
export function createOptimizedMatcher(
  type: "string" | "fileitem" = "string",
): OptimizedFuzzyMatcher | OptimizedFileItemMatcher {
  if (type === "fileitem") {
    return new OptimizedFileItemMatcher({
      maxResults: 1000,
      minQueryLength: 1,
    });
  }

  return new OptimizedFuzzyMatcher({
    maxCacheSize: 100,
    enableCache: true,
    chunkSize: 5000,
    earlyTerminationThreshold: 0.1,
  });
}

/**
 * Checks if a query matches a target (boolean check without scoring)
 */
export function hasMatch(query: string, target: string, caseSensitive = false): boolean {
  if (!query || query.length === 0) {
    return true;
  }

  if (!target || target.length === 0) {
    return false;
  }

  const normalizedQuery = caseSensitive ? query : query.toLowerCase();
  const normalizedTarget = caseSensitive ? target : target.toLowerCase();

  let targetIndex = 0;

  for (let i = 0; i < normalizedQuery.length; i++) {
    const char = normalizedQuery[i];
    let found = false;

    while (targetIndex < normalizedTarget.length) {
      if (normalizedTarget[targetIndex] === char) {
        targetIndex++;
        found = true;
        break;
      }
      targetIndex++;
    }

    if (!found) {
      return false;
    }
  }

  return true;
}
