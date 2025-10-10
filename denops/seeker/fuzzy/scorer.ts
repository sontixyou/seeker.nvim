/**
 * Fuzzy Match Scorer
 *
 * Provides advanced scoring and ranking for fuzzy match results.
 * Implements relevance sorting with tie-breaking.
 */

import type { FileItem, SearchResult } from "../types/index.ts";

/**
 * Scoring weights for different match qualities
 */
export interface ScoringWeights {
  /** Weight for exact matches */
  exactMatch: number;
  /** Weight for word boundary matches */
  wordBoundary: number;
  /** Weight for consecutive character matches */
  consecutive: number;
  /** Weight for camelCase matches */
  camelCase: number;
  /** Weight for early position matches */
  earlyPosition: number;
  /** Weight for shorter paths */
  pathLength: number;
}

/**
 * Default scoring weights
 */
export const DEFAULT_WEIGHTS: ScoringWeights = {
  exactMatch: 100,
  wordBoundary: 10,
  consecutive: 5,
  camelCase: 8,
  earlyPosition: 3,
  pathLength: 2,
};

/**
 * Sorts FileItems by relevance score
 *
 * @param items - Array of FileItems with scores
 * @param weights - Custom scoring weights (optional)
 * @returns Sorted array (highest scores first)
 */
export function sortFileItemsByScore(
  items: FileItem[],
  _weights: Partial<ScoringWeights> = {},
): FileItem[] {
  return items.sort((a, b) => {
    // Primary sort by score (descending)
    const scoreA = a.score ?? 0;
    const scoreB = b.score ?? 0;

    if (scoreA !== scoreB) {
      return scoreB - scoreA;
    }

    // Tie-breaker 1: Shorter paths rank higher
    const pathLengthDiff = a.path.length - b.path.length;
    if (pathLengthDiff !== 0) {
      return pathLengthDiff;
    }

    // Tie-breaker 2: Alphabetical order
    return a.path.localeCompare(b.path);
  });
}

/**
 * Sorts SearchResults by relevance score
 *
 * @param results - Array of SearchResults with scores
 * @param weights - Custom scoring weights (optional)
 * @returns Sorted array (highest scores first)
 */
export function sortSearchResultsByScore(
  results: SearchResult[],
  _weights: Partial<ScoringWeights> = {},
): SearchResult[] {
  return results.sort((a, b) => {
    // Primary sort by score (descending)
    const scoreA = a.score ?? 0;
    const scoreB = b.score ?? 0;

    if (scoreA !== scoreB) {
      return scoreB - scoreA;
    }

    // Tie-breaker 1: Fewer matches in line (more specific)
    const matchCountDiff = a.matches.length - b.matches.length;
    if (matchCountDiff !== 0) {
      return matchCountDiff;
    }

    // Tie-breaker 2: Earlier line number
    const lineNumberDiff = a.lineNumber - b.lineNumber;
    if (lineNumberDiff !== 0) {
      return lineNumberDiff;
    }

    // Tie-breaker 3: Path comparison
    return a.path.localeCompare(b.path);
  });
}

/**
 * Calculates enhanced score for a file path match
 *
 * Factors considered:
 * - Exact matches
 * - Word boundaries (/, -, _, .)
 * - CamelCase matches
 * - Consecutive characters
 * - Match position
 * - Path length
 */
export function calculateFilePathScore(
  query: string,
  path: string,
  positions: number[],
  weights: Partial<ScoringWeights> = {},
): number {
  const finalWeights = { ...DEFAULT_WEIGHTS, ...weights };
  let score = 0;

  const normalizedQuery = query.toLowerCase();
  const normalizedPath = path.toLowerCase();

  // Exact match bonus
  if (normalizedPath === normalizedQuery) {
    score += finalWeights.exactMatch;
  }

  // Check if path contains query as substring
  if (normalizedPath.includes(normalizedQuery)) {
    score += finalWeights.exactMatch / 2;
  }

  // Word boundary matches
  score += countWordBoundaryMatches(normalizedPath, positions) *
    finalWeights.wordBoundary;

  // Consecutive character matches
  score += countConsecutiveMatches(positions) * finalWeights.consecutive;

  // CamelCase matches
  score += countCamelCaseMatches(path, positions) * finalWeights.camelCase;

  // Early position bonus (matches near start of path)
  if (positions.length > 0) {
    const firstPosition = positions[0];
    const positionScore = (path.length - firstPosition) / path.length;
    score += positionScore * finalWeights.earlyPosition;
  }

  // Shorter path bonus
  const lengthScore = 1 / (path.length + 1);
  score += lengthScore * finalWeights.pathLength;

  return score;
}

/**
 * Counts matches at word boundaries
 *
 * Word boundaries include: start of string, after /, -, _, .
 */
function countWordBoundaryMatches(
  path: string,
  positions: number[],
): number {
  let count = 0;
  const wordBoundaryChars = ["/" , "-", "_", "."];

  for (const pos of positions) {
    if (pos === 0) {
      // Start of string
      count++;
    } else if (wordBoundaryChars.includes(path[pos - 1])) {
      // After a word boundary character
      count++;
    }
  }

  return count;
}

/**
 * Counts consecutive character matches
 */
function countConsecutiveMatches(positions: number[]): number {
  if (positions.length <= 1) {
    return 0;
  }

  let count = 0;
  for (let i = 1; i < positions.length; i++) {
    if (positions[i] === positions[i - 1] + 1) {
      count++;
    }
  }

  return count;
}

/**
 * Counts matches at camelCase boundaries
 *
 * Example: "gU" matches "getUserData" at 'g' and 'U'
 */
function countCamelCaseMatches(path: string, positions: number[]): number {
  let count = 0;

  for (const pos of positions) {
    if (pos > 0) {
      const currentChar = path[pos];
      const prevChar = path[pos - 1];

      // Check if current char is uppercase and previous is lowercase
      if (
        currentChar >= "A" && currentChar <= "Z" &&
        prevChar >= "a" && prevChar <= "z"
      ) {
        count++;
      }
    }
  }

  return count;
}

/**
 * Ranks items by relevance with custom comparator
 *
 * @param items - Items to rank
 * @param getScore - Function to extract score from item
 * @param tieBreaker - Optional tie-breaking function
 * @returns Ranked items
 */
export function rankByRelevance<T>(
  items: T[],
  getScore: (item: T) => number,
  tieBreaker?: (a: T, b: T) => number,
): T[] {
  return items.sort((a, b) => {
    const scoreA = getScore(a);
    const scoreB = getScore(b);

    if (scoreA !== scoreB) {
      return scoreB - scoreA; // Descending order
    }

    // Use tie-breaker if provided
    if (tieBreaker) {
      return tieBreaker(a, b);
    }

    return 0;
  });
}

/**
 * Filters items below a minimum score threshold
 */
export function filterByMinScore<T extends { score?: number }>(
  items: T[],
  minScore: number,
): T[] {
  return items.filter((item) => (item.score ?? 0) >= minScore);
}

/**
 * Limits results to top N items
 */
export function limitResults<T>(items: T[], maxResults: number): T[] {
  return items.slice(0, maxResults);
}

/**
 * Groups results by a key function
 *
 * Useful for grouping SearchResults by file path
 */
export function groupResults<T, K>(
  items: T[],
  getKey: (item: T) => K,
): Map<K, T[]> {
  const groups = new Map<K, T[]>();

  for (const item of items) {
    const key = getKey(item);
    const group = groups.get(key) || [];
    group.push(item);
    groups.set(key, group);
  }

  return groups;
}

/**
 * Normalizes scores to 0-1 range
 */
export function normalizeScores<T extends { score?: number }>(
  items: T[],
): T[] {
  if (items.length === 0) {
    return items;
  }

  const maxScore = Math.max(...items.map((item) => item.score ?? 0));

  if (maxScore === 0) {
    return items;
  }

  return items.map((item) => ({
    ...item,
    score: (item.score ?? 0) / maxScore,
  }));
}

/**
 * Calculates average score for a group of items
 */
export function calculateAverageScore<T extends { score?: number }>(
  items: T[],
): number {
  if (items.length === 0) {
    return 0;
  }

  const sum = items.reduce((acc, item) => acc + (item.score ?? 0), 0);
  return sum / items.length;
}

/**
 * Merges and sorts multiple result sets
 */
export function mergeAndSortResults<T extends { score?: number }>(
  ...resultSets: T[][]
): T[] {
  const merged = resultSets.flat();
  return merged.sort((a, b) => (b.score ?? 0) - (a.score ?? 0));
}
