/**
 * Buffer Content Renderer
 *
 * Renders picker items to Neovim buffers:
 * - File path formatting
 * - Grep result formatting with match highlighting
 * - Line truncation and wrapping
 * - Selected item highlighting
 */

import type { Denops } from "jsr:@denops/std@^7.0.0";
import { batch } from "jsr:@denops/std@^7.0.0/batch";
import type { FileItem, SearchResult } from "../types/index.ts";

/**
 * Render options
 */
export interface RenderOptions {
  /** Maximum width for rendering (for truncation) */
  maxWidth?: number;
  /** Show line numbers */
  showLineNumbers?: boolean;
  /** Selected item index (for highlighting) */
  selectedIndex?: number;
}

/**
 * Renders file items to buffer lines
 *
 * @param items - Array of FileItems
 * @param options - Render options
 * @returns Array of formatted lines
 */
export function renderFileItems(
  items: FileItem[],
  options: RenderOptions = {},
): string[] {
  const { maxWidth, selectedIndex = 0 } = options;

  return items.map((item, index) => {
    let line = item.path;

    // Add selection indicator
    if (index === selectedIndex) {
      line = `> ${line}`;
    } else {
      line = `  ${line}`;
    }

    // Truncate if needed
    if (maxWidth && line.length > maxWidth) {
      line = line.substring(0, maxWidth - 3) + "...";
    }

    return line;
  });
}

/**
 * Renders search results to buffer lines
 *
 * @param results - Array of SearchResults
 * @param options - Render options
 * @returns Array of formatted lines
 */
export function renderSearchResults(
  results: SearchResult[],
  options: RenderOptions = {},
): string[] {
  const { maxWidth, selectedIndex = 0 } = options;

  return results.map((result, index) => {
    // Format: path:lineNumber: lineText
    let line = `${result.path}:${result.lineNumber}: ${result.lineText.trim()}`;

    // Add selection indicator
    if (index === selectedIndex) {
      line = `> ${line}`;
    } else {
      line = `  ${line}`;
    }

    // Truncate if needed
    if (maxWidth && line.length > maxWidth) {
      line = line.substring(0, maxWidth - 3) + "...";
    }

    return line;
  });
}

/**
 * Renders items with line numbers
 *
 * @param lines - Array of lines
 * @param startLine - Starting line number (default: 1)
 * @returns Array of lines with line numbers prepended
 */
export function renderWithLineNumbers(
  lines: string[],
  startLine = 1,
): string[] {
  const maxDigits = String(startLine + lines.length - 1).length;

  return lines.map((line, index) => {
    const lineNum = String(startLine + index).padStart(maxDigits, " ");
    return `${lineNum} │ ${line}`;
  });
}

/**
 * Renders buffer content with optional header and footer
 *
 * @param denops - Denops instance
 * @param bufferId - Buffer ID
 * @param lines - Content lines
 * @param header - Optional header lines
 * @param footer - Optional footer lines
 */
export async function renderBufferContent(
  denops: Denops,
  bufferId: number,
  lines: string[],
  header: string[] = [],
  footer: string[] = [],
): Promise<void> {
  const allLines = [...header, ...lines, ...footer];

  await batch(denops, async (denops) => {
    // Make buffer modifiable
    await denops.call("nvim_buf_set_option", bufferId, "modifiable", true);

    // Set all lines
    await denops.call("nvim_buf_set_lines", bufferId, 0, -1, false, allLines);

    // Make buffer non-modifiable
    await denops.call("nvim_buf_set_option", bufferId, "modifiable", false);
  });
}

/**
 * Sets syntax highlighting for matches
 *
 * @param denops - Denops instance
 * @param bufferId - Buffer ID
 * @param namespace - Namespace ID for highlights
 * @param lineIndex - Line index (0-based)
 * @param matches - Array of [start, end] positions
 * @param hlGroup - Highlight group name
 */
export async function highlightMatches(
  denops: Denops,
  bufferId: number,
  namespace: number,
  lineIndex: number,
  matches: Array<[number, number]>,
  hlGroup = "Search",
): Promise<void> {
  for (const [start, end] of matches) {
    await denops.call(
      "nvim_buf_add_highlight",
      bufferId,
      namespace,
      hlGroup,
      lineIndex,
      start,
      end,
    );
  }
}

/**
 * Highlights selected line
 *
 * @param denops - Denops instance
 * @param bufferId - Buffer ID
 * @param namespace - Namespace ID for highlights
 * @param lineIndex - Line index (0-based)
 * @param hlGroup - Highlight group name
 */
export async function highlightSelectedLine(
  denops: Denops,
  bufferId: number,
  namespace: number,
  lineIndex: number,
  hlGroup = "CursorLine",
): Promise<void> {
  await denops.call(
    "nvim_buf_add_highlight",
    bufferId,
    namespace,
    hlGroup,
    lineIndex,
    0,
    -1,
  );
}

/**
 * Clears all highlights in buffer
 *
 * @param denops - Denops instance
 * @param bufferId - Buffer ID
 * @param namespace - Namespace ID for highlights
 */
export async function clearHighlights(
  denops: Denops,
  bufferId: number,
  namespace: number,
): Promise<void> {
  await denops.call("nvim_buf_clear_namespace", bufferId, namespace, 0, -1);
}

/**
 * Creates a namespace for highlights
 *
 * @param denops - Denops instance
 * @param name - Namespace name
 * @returns Namespace ID
 */
export async function createNamespace(
  denops: Denops,
  name: string,
): Promise<number> {
  return await denops.call("nvim_create_namespace", name) as number;
}

/**
 * Formats file path for display (shortens home directory)
 *
 * @param path - File path
 * @returns Formatted path
 */
export function formatFilePath(path: string): string {
  const home = Deno.env.get("HOME");
  if (home && path.startsWith(home)) {
    return "~" + path.substring(home.length);
  }
  return path;
}

/**
 * Truncates line to fit width
 *
 * @param line - Line to truncate
 * @param maxWidth - Maximum width
 * @param ellipsis - Ellipsis string (default: "...")
 * @returns Truncated line
 */
export function truncateLine(
  line: string,
  maxWidth: number,
  ellipsis = "...",
): string {
  if (line.length <= maxWidth) {
    return line;
  }
  return line.substring(0, maxWidth - ellipsis.length) + ellipsis;
}

/**
 * Centers text within a given width
 *
 * @param text - Text to center
 * @param width - Total width
 * @returns Centered text
 */
export function centerText(text: string, width: number): string {
  if (text.length >= width) {
    return text;
  }
  const padding = Math.floor((width - text.length) / 2);
  return " ".repeat(padding) + text;
}

/**
 * Creates a status line
 *
 * @param current - Current index (1-based)
 * @param total - Total items
 * @param query - Search query
 * @returns Formatted status line
 */
export function createStatusLine(
  current: number,
  total: number,
  query: string,
): string {
  const position = `${current}/${total}`;
  const queryStr = query ? ` | Query: "${query}"` : "";
  return `${position}${queryStr}`;
}

/**
 * Renders empty state message
 *
 * @param message - Message to display
 * @param width - Window width
 * @returns Array of lines
 */
export function renderEmptyState(message: string, width: number): string[] {
  const lines: string[] = [];
  const emptyLine = " ".repeat(width);

  // Add some spacing
  lines.push(emptyLine);
  lines.push(emptyLine);

  // Center the message
  lines.push(centerText(message, width));

  lines.push(emptyLine);
  lines.push(emptyLine);

  return lines;
}

/**
 * Renders loading state
 *
 * @param width - Window width
 * @returns Array of lines
 */
export function renderLoadingState(width: number): string[] {
  return renderEmptyState("Loading...", width);
}

/**
 * Renders error state
 *
 * @param error - Error message
 * @param width - Window width
 * @returns Array of lines
 */
export function renderErrorState(error: string, width: number): string[] {
  const lines = renderEmptyState("Error", width);
  // Add error message
  lines.push(centerText(error, width));
  return lines;
}
