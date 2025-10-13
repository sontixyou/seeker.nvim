/**
 * Floating Window Manager
 *
 * Manages Neovim floating windows for picker UIs:
 * - Window creation and configuration
 * - Centered positioning
 * - Border styles
 * - Window lifecycle management
 */

import type { Denops } from "jsr:@denops/std@^7.0.0";
import { batch } from "jsr:@denops/std@^7.0.0/batch";
import type { BorderStyle, WindowConfig } from "../types/index.ts";

/**
 * Floating window instance
 */
export interface FloatingWindow {
  /** Window ID */
  windowId: number;
  /** Buffer ID */
  bufferId: number;
  /** Window configuration */
  config: WindowConfig;
}

/**
 * Border character mappings for different styles
 */
const BORDER_CHARS: Record<BorderStyle, string[]> = {
  none: [],
  single: ["─", "│", "─", "│", "┌", "┐", "┘", "└"],
  double: ["═", "║", "═", "║", "╔", "╗", "╝", "╚"],
  rounded: ["─", "│", "─", "│", "╭", "╮", "╯", "╰"],
  solid: ["▀", "▐", "▄", "▌", "▛", "▜", "▟", "▙"],
};

/**
 * Creates a centered floating window
 *
 * @param denops - Denops instance
 * @param config - Window configuration
 * @returns FloatingWindow instance
 */
export async function createFloatingWindow(
  denops: Denops,
  config: WindowConfig,
): Promise<FloatingWindow> {
  // Create a new buffer for the floating window
  const bufferId = await denops.call("nvim_create_buf", false, true) as number;

  // Configure window options
  const windowOptions: Record<string, unknown> = {
    relative: "editor",
    width: config.width,
    height: config.height,
    row: config.row,
    col: config.col,
    style: "minimal",
    border: BORDER_CHARS[config.border] || BORDER_CHARS.rounded,
    title: config.title || "",
    title_pos: "center",
  };

  // Open the floating window
  const windowId = await denops.call(
    "nvim_open_win",
    bufferId,
    true,
    windowOptions,
  ) as number;

  // Set buffer options
  await batch(denops, async (denops) => {
    // Make buffer modifiable initially (will be set to nomodifiable after rendering)
    await denops.call("nvim_buf_set_option", bufferId, "modifiable", true);

    // Set buffer type to nofile (scratch buffer)
    await denops.call("nvim_buf_set_option", bufferId, "buftype", "nofile");

    // Don't show buffer in buffer list
    await denops.call("nvim_buf_set_option", bufferId, "buflisted", false);

    // Set buffer name
    await denops.call(
      "nvim_buf_set_option",
      bufferId,
      "bufhidden",
      "wipe",
    );
  });

  return {
    windowId,
    bufferId,
    config,
  };
}

/**
 * Calculates centered window position
 *
 * @param denops - Denops instance
 * @param width - Window width
 * @param height - Window height
 * @returns Object with row and col positions
 */
export async function calculateCenteredPosition(
  denops: Denops,
  width: number,
  height: number,
): Promise<{ row: number; col: number }> {
  // Get editor dimensions
  const columns = await denops.call("nvim_get_option", "columns") as number;
  const lines = await denops.call("nvim_get_option", "lines") as number;

  // Calculate centered position
  const row = Math.floor((lines - height) / 2);
  const col = Math.floor((columns - width) / 2);

  return { row, col };
}

/**
 * Creates a centered floating window with calculated position
 *
 * @param denops - Denops instance
 * @param width - Window width (or percentage 0-1)
 * @param height - Window height (or percentage 0-1)
 * @param border - Border style
 * @param title - Window title
 * @returns FloatingWindow instance
 */
export async function createCenteredFloatingWindow(
  denops: Denops,
  width: number | string,
  height: number | string,
  border: BorderStyle = "rounded",
  title = "",
): Promise<FloatingWindow> {
  // Get editor dimensions
  const columns = await denops.call("nvim_get_option", "columns") as number;
  const lines = await denops.call("nvim_get_option", "lines") as number;

  // Calculate actual dimensions
  let actualWidth: number;
  let actualHeight: number;

  if (typeof width === "number") {
    // If width is between 0 and 1, treat as percentage
    actualWidth = width <= 1 ? Math.floor(columns * width) : width;
  } else {
    // Parse percentage string (e.g., "80%")
    const percentage = parseFloat(width) / 100;
    actualWidth = Math.floor(columns * percentage);
  }

  if (typeof height === "number") {
    // If height is between 0 and 1, treat as percentage
    actualHeight = height <= 1 ? Math.floor(lines * height) : height;
  } else {
    // Parse percentage string (e.g., "60%")
    const percentage = parseFloat(height) / 100;
    actualHeight = Math.floor(lines * percentage);
  }

  // Calculate centered position
  const { row, col } = await calculateCenteredPosition(
    denops,
    actualWidth,
    actualHeight,
  );

  // Create window with calculated config
  const config: WindowConfig = {
    width: actualWidth,
    height: actualHeight,
    row,
    col,
    border,
    title,
  };

  return await createFloatingWindow(denops, config);
}

/**
 * Closes a floating window
 *
 * @param denops - Denops instance
 * @param window - FloatingWindow instance
 */
export async function closeFloatingWindow(
  denops: Denops,
  window: FloatingWindow,
): Promise<void> {
  try {
    // Check if window is still valid
    const valid = await denops.call("nvim_win_is_valid", window.windowId);

    if (valid) {
      await denops.call("nvim_win_close", window.windowId, true);
    }
  } catch (error) {
    // Window might already be closed, ignore error
    console.error("Error closing floating window:", error);
  }
}

/**
 * Updates floating window size
 *
 * @param denops - Denops instance
 * @param window - FloatingWindow instance
 * @param width - New width
 * @param height - New height
 */
export async function resizeFloatingWindow(
  denops: Denops,
  window: FloatingWindow,
  width: number,
  height: number,
): Promise<void> {
  const config = {
    relative: "editor",
    width,
    height,
  };

  await denops.call("nvim_win_set_config", window.windowId, config);

  // Update stored config
  window.config.width = width;
  window.config.height = height;
}

/**
 * Sets window title
 *
 * @param denops - Denops instance
 * @param window - FloatingWindow instance
 * @param title - New title
 */
export async function setWindowTitle(
  denops: Denops,
  window: FloatingWindow,
  title: string,
): Promise<void> {
  const config = {
    title,
    title_pos: "center",
  };

  await denops.call("nvim_win_set_config", window.windowId, config);
  window.config.title = title;
}

/**
 * Checks if window is valid and open
 *
 * @param denops - Denops instance
 * @param window - FloatingWindow instance
 * @returns true if window is valid
 */
export async function isWindowValid(
  denops: Denops,
  window: FloatingWindow,
): Promise<boolean> {
  try {
    return await denops.call("nvim_win_is_valid", window.windowId) as boolean;
  } catch {
    return false;
  }
}

/**
 * Sets buffer content
 *
 * @param denops - Denops instance
 * @param bufferId - Buffer ID
 * @param lines - Array of lines to set
 */
export async function setBufferLines(
  denops: Denops,
  bufferId: number,
  lines: string[],
): Promise<void> {
  await batch(denops, async (denops) => {
    // Make buffer modifiable
    await denops.call("nvim_buf_set_option", bufferId, "modifiable", true);

    // Set lines
    await denops.call(
      "nvim_buf_set_lines",
      bufferId,
      0,
      -1,
      false,
      lines,
    );

    // Make buffer non-modifiable
    await denops.call("nvim_buf_set_option", bufferId, "modifiable", false);
  });
}

/**
 * Clears buffer content
 *
 * @param denops - Denops instance
 * @param bufferId - Buffer ID
 */
export async function clearBuffer(
  denops: Denops,
  bufferId: number,
): Promise<void> {
  await setBufferLines(denops, bufferId, []);
}

/**
 * Sets cursor position in window
 *
 * @param denops - Denops instance
 * @param windowId - Window ID
 * @param line - Line number (1-indexed)
 * @param col - Column number (0-indexed)
 */
export async function setCursorPosition(
  denops: Denops,
  windowId: number,
  line: number,
  col: number,
): Promise<void> {
  await denops.call("nvim_win_set_cursor", windowId, [line, col]);
}

/**
 * Gets current cursor position
 *
 * @param denops - Denops instance
 * @param windowId - Window ID
 * @returns [line, col] where line is 1-indexed and col is 0-indexed
 */
export async function getCursorPosition(
  denops: Denops,
  windowId: number,
): Promise<[number, number]> {
  return await denops.call("nvim_win_get_cursor", windowId) as [number, number];
}

/**
 * Sets window option
 *
 * @param denops - Denops instance
 * @param windowId - Window ID
 * @param option - Option name
 * @param value - Option value
 */
export async function setWindowOption(
  denops: Denops,
  windowId: number,
  option: string,
  value: unknown,
): Promise<void> {
  await denops.call("nvim_win_set_option", windowId, option, value);
}

/**
 * Creates default picker window configuration
 *
 * @param denops - Denops instance
 * @param title - Window title
 * @returns WindowConfig
 */
export async function createDefaultPickerConfig(
  denops: Denops,
  title: string,
): Promise<WindowConfig> {
  const columns = await denops.call("nvim_get_option", "columns") as number;
  const lines = await denops.call("nvim_get_option", "lines") as number;

  // Default: 80% width, 60% height
  const width = Math.floor(columns * 0.8);
  const height = Math.floor(lines * 0.6);

  const { row, col } = await calculateCenteredPosition(denops, width, height);

  return {
    width,
    height,
    row,
    col,
    border: "rounded",
    title,
  };
}
