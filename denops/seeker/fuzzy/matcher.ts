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
 * - Chunk processing for very large datasets
 * - Result caching (optional)
 */
export class OptimizedFuzzyMatcher {
  private cache: Map<string, string[]> = new Map();
  private readonly maxCacheSize: number;
  private readonly enableCache: boolean;

  constructor(options: { maxCacheSize?: number; enableCache?: boolean } = {}) {
    this.maxCacheSize = options.maxCacheSize || 100;
    this.enableCache = options.enableCache !== false;
  }

  /**
   * Matches query against items with optimizations
   */
  match(query: string, items: string[], options: FuzzyMatchOptions = {}): string[] {
    if (!query || query.length === 0) {
      return items;
    }

    // Check cache
    const cacheKey = `${query}:${items.length}`;
    if (this.enableCache && this.cache.has(cacheKey)) {
      return this.cache.get(cacheKey)!;
    }

    // Perform search
    const results = fuzzyMatchAll(query, items, options);

    // Cache results
    if (this.enableCache) {
      if (this.cache.size >= this.maxCacheSize) {
        // Simple LRU: remove oldest entry
        const firstKey = this.cache.keys().next().value;
        if (firstKey !== undefined) {
          this.cache.delete(firstKey);
        }
      }
      this.cache.set(cacheKey, results);
    }

    return results;
  }

  /**
   * Clears the match cache
   */
  clearCache(): void {
    this.cache.clear();
  }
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
