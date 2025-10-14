/**
 * Data Validation Functions
 *
 * Validates all entities according to data-model.md validation rules
 */

import {
  PickerState,
  PickerType,
} from "../types/index.ts";
import type {
  BorderStyle,
  FileItem,
  Match,
  PickerConfig,
  PickerInstance,
  Query,
  SearchResult,
  WindowConfig,
} from "../types/index.ts";

/**
 * Validates a FileItem
 * @throws Error if validation fails
 */
export function validateFileItem(item: FileItem): void {
  if (!item.path || item.path.trim() === "") {
    throw new Error("FileItem path must not be empty");
  }

  if (!item.absolutePath || item.absolutePath.trim() === "") {
    throw new Error("FileItem absolutePath must not be empty");
  }

  if (item.score !== undefined && item.score < 0) {
    throw new Error("FileItem score must be >= 0");
  }

  if (item.positions !== undefined) {
    // Check positions are sorted ascending
    for (let i = 1; i < item.positions.length; i++) {
      if (item.positions[i] <= item.positions[i - 1]) {
        throw new Error("FileItem positions must be sorted ascending");
      }
    }
  }
}

/**
 * Validates a Match
 * @throws Error if validation fails
 */
export function validateMatch(match: Match): void {
  if (!match.text || match.text.length === 0) {
    throw new Error("Match text must not be empty");
  }

  if (match.start < 0) {
    throw new Error("Match start must be >= 0");
  }

  if (match.end <= match.start) {
    throw new Error("Match end must be > start");
  }

  const expectedLength = match.end - match.start;
  if (match.text.length !== expectedLength) {
    throw new Error(
      `Match text length (${match.text.length}) must equal end - start (${expectedLength})`,
    );
  }
}

/**
 * Validates a SearchResult
 * @throws Error if validation fails
 */
export function validateSearchResult(result: SearchResult): void {
  if (!result.path || result.path.trim() === "") {
    throw new Error("SearchResult path must not be empty");
  }

  if (!result.absolutePath || result.absolutePath.trim() === "") {
    throw new Error("SearchResult absolutePath must not be empty");
  }

  if (result.lineNumber < 1) {
    throw new Error("SearchResult lineNumber must be >= 1");
  }

  if (result.columnNumber !== undefined && result.columnNumber < 0) {
    throw new Error("SearchResult columnNumber must be >= 0");
  }

  if (!result.lineText || result.lineText.length === 0) {
    throw new Error("SearchResult lineText must not be empty");
  }

  if (!result.matches || result.matches.length === 0) {
    throw new Error("SearchResult matches array must not be empty");
  }

  // Validate each match
  for (const match of result.matches) {
    validateMatch(match);

    // Check match is within lineText bounds
    if (match.end > result.lineText.length) {
      throw new Error(
        `Match end position (${match.end}) exceeds lineText length (${result.lineText.length})`,
      );
    }
  }

  if (result.score !== undefined && result.score < 0) {
    throw new Error("SearchResult score must be >= 0");
  }
}

/**
 * Validates a Query
 * @throws Error if validation fails
 */
export function validateQuery(query: Query): void {
  // raw can be any string, including empty
  if (query.raw === undefined || query.raw === null) {
    throw new Error("Query raw must be defined");
  }

  // normalized must be lowercase trimmed version of raw
  const expectedNormalized = query.raw.trim().toLowerCase();
  if (query.normalized !== expectedNormalized) {
    throw new Error(
      `Query normalized must equal raw.trim().toLowerCase() (expected: "${expectedNormalized}", got: "${query.normalized}")`,
    );
  }

  // isEmpty must match normalized.length === 0
  const expectedIsEmpty = query.normalized.length === 0;
  if (query.isEmpty !== expectedIsEmpty) {
    throw new Error(
      `Query isEmpty must be ${expectedIsEmpty} (normalized length: ${query.normalized.length})`,
    );
  }
}

/**
 * Validates a PickerType enum value
 * @throws Error if validation fails
 */
export function validatePickerType(type: string): void {
  const validTypes = [
    PickerType.FindFiles,
    PickerType.GitFiles,
    PickerType.GrepString,
    PickerType.LiveGrep,
  ];

  if (!validTypes.includes(type as PickerType)) {
    throw new Error(
      `Invalid PickerType: ${type}. Must be one of: ${validTypes.join(", ")}`,
    );
  }
}

/**
 * Validates a PickerState enum value
 * @throws Error if validation fails
 */
export function validatePickerState(state: string): void {
  const validStates = [
    PickerState.Initializing,
    PickerState.Loading,
    PickerState.Ready,
    PickerState.Searching,
    PickerState.Selecting,
    PickerState.Closing,
    PickerState.Error,
  ];

  if (!validStates.includes(state as PickerState)) {
    throw new Error(
      `Invalid PickerState: ${state}. Must be one of: ${validStates.join(", ")}`,
    );
  }
}

/**
 * Validates a BorderStyle
 * @throws Error if validation fails
 */
export function validateBorderStyle(border: string): void {
  const validBorders: BorderStyle[] = [
    "none",
    "single",
    "double",
    "rounded",
    "solid",
  ];

  if (!validBorders.includes(border as BorderStyle)) {
    throw new Error(
      `Invalid BorderStyle: ${border}. Must be one of: ${validBorders.join(", ")}`,
    );
  }
}

/**
 * Validates a WindowConfig
 * @throws Error if validation fails
 */
export function validateWindowConfig(config: WindowConfig): void {
  if (config.width <= 0) {
    throw new Error("WindowConfig width must be > 0");
  }

  if (config.height <= 0) {
    throw new Error("WindowConfig height must be > 0");
  }

  if (config.row < 0) {
    throw new Error("WindowConfig row must be >= 0");
  }

  if (config.col < 0) {
    throw new Error("WindowConfig col must be >= 0");
  }

  validateBorderStyle(config.border);

  // title can be empty
}

/**
 * Validates a PickerConfig
 * @throws Error if validation fails
 */
export function validatePickerConfig(config: PickerConfig): void {
  if (!config.prompt || config.prompt.trim() === "") {
    throw new Error("PickerConfig prompt must not be empty");
  }

  // cwd should be a valid path (checked elsewhere)

  if (config.maxResults <= 0) {
    throw new Error("PickerConfig maxResults must be > 0");
  }

  if (config.maxFileSize <= 0) {
    throw new Error("PickerConfig maxFileSize must be > 0");
  }

  if (config.debounceMs < 0) {
    throw new Error("PickerConfig debounceMs must be >= 0");
  }

  validateWindowConfig(config.windowConfig);
}

/**
 * Validates a PickerInstance
 * @throws Error if validation fails
 */
export function validatePickerInstance(instance: PickerInstance): void {
  if (!instance.id || instance.id.trim() === "") {
    throw new Error("PickerInstance id must not be empty");
  }

  validatePickerType(instance.type);

  // query can be empty string
  if (instance.query === undefined || instance.query === null) {
    throw new Error("PickerInstance query must be defined");
  }

  // items can be empty array
  if (!Array.isArray(instance.items)) {
    throw new Error("PickerInstance items must be an array");
  }

  // filteredItems must be subset of items (or reference same items)
  if (!Array.isArray(instance.filteredItems)) {
    throw new Error("PickerInstance filteredItems must be an array");
  }

  // selectedIndex must be valid for filteredItems
  if (instance.filteredItems.length > 0) {
    if (
      instance.selectedIndex < 0 ||
      instance.selectedIndex >= instance.filteredItems.length
    ) {
      throw new Error(
        `PickerInstance selectedIndex (${instance.selectedIndex}) must be >= 0 and < filteredItems.length (${instance.filteredItems.length})`,
      );
    }
  } else {
    // If no filtered items, selectedIndex should be 0
    if (instance.selectedIndex !== 0) {
      throw new Error(
        "PickerInstance selectedIndex must be 0 when filteredItems is empty",
      );
    }
  }

  validatePickerState(instance.state);
}

/**
 * Creates a Query object from a raw string
 */
export function createQuery(raw: string): Query {
  const normalized = raw.trim().toLowerCase();
  return {
    raw,
    normalized,
    isEmpty: normalized.length === 0,
  };
}

/**
 * Checks if a value is a valid file path
 */
export function isValidPath(path: string): boolean {
  return path !== null && path !== undefined && path.trim().length > 0;
}

/**
 * Checks if a FileItem is valid (returns boolean instead of throwing)
 */
export function isValidFileItem(item: FileItem): boolean {
  try {
    validateFileItem(item);
    return true;
  } catch {
    return false;
  }
}

/**
 * Checks if a SearchResult is valid (returns boolean instead of throwing)
 */
export function isValidSearchResult(result: SearchResult): boolean {
  try {
    validateSearchResult(result);
    return true;
  } catch {
    return false;
  }
}
