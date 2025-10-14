/**
 * Prompt Buffer Implementation
 *
 * Provides interactive input buffer functionality for fuzzy picker:
 * - Creates regular Neovim buffer with last line as input
 * - Monitors user input with TextChangedI autocmd
 * - Debounces query changes for performance
 * - Handles Enter key submission
 * - Manages buffer lifecycle and cleanup
 */

import type { Denops } from "jsr:@denops/std@^7.0.0";
import type {
  PromptBuffer,
  PromptBufferOptions,
} from "../types/index.ts";
import { debounce } from "../utils/debounce.ts";
import { logDebug } from "../utils/error_handler.ts";

/**
 * Global map to store prompt buffer callbacks
 * Key: bufferId, Value: debounced callback function
 */
const promptBufferCallbacks = new Map<number, (query: string) => void>();

/**
 * Global map to store prompt prefixes
 * Key: bufferId, Value: prompt prefix (e.g., "> ")
 */
const promptPrefixes = new Map<number, string>();

/**
 * Handler for prompt buffer text changes
 * Called by autocmd when TextChangedI event fires
 *
 * @param denops - Denops instance
 * @param bufferId - Buffer ID
 */
export async function handlePromptBufferChanged(
  denops: Denops,
  bufferId: number,
): Promise<void> {
  const callback = promptBufferCallbacks.get(bufferId);
  if (!callback) {
    return;
  }

  try {
    const query = await getPromptText(denops, bufferId);
    callback(query);
  } catch (error) {
    logDebug("Error in handlePromptBufferChanged:", error);
  }
}

/**
 * Creates a buffer for interactive input
 *
 * Uses a regular buffer with the last line as the input line.
 * Results are displayed above the input line.
 *
 * @param denops - Denops instance
 * @param options - Prompt buffer options
 * @returns PromptBuffer instance
 *
 * @example
 * ```typescript
 * const promptBuffer = await createPromptBuffer(denops, {
 *   prompt: "> ",
 *   onQueryChange: async (query) => {
 *     await filterResults(query);
 *   },
 *   onSubmit: async (query) => {
 *     await selectResult();
 *   },
 *   debounceMs: 200,
 * });
 * ```
 */
export async function createPromptBuffer(
  denops: Denops,
  options: PromptBufferOptions = {},
): Promise<PromptBuffer> {
  const {
    prompt = "> ",
    initialQuery = "",
    onQueryChange,
    // onSubmit is not used yet - will be handled via key mapping
    debounceMs = 200,
  } = options;

  logDebug("Creating prompt buffer with options:", options);

  // Create buffer
  const bufferId = await denops.call("nvim_create_buf", false, true) as number;

  if (!bufferId || bufferId === 0) {
    throw new Error("Failed to create prompt buffer");
  }

  // Set buffer options (use regular buffer, not prompt buffer)
  await denops.call("nvim_buf_set_option", bufferId, "buftype", "nofile");
  await denops.call("nvim_buf_set_option", bufferId, "modifiable", true);
  await denops.call("nvim_buf_set_option", bufferId, "bufhidden", "wipe");
  await denops.call("nvim_buf_set_option", bufferId, "swapfile", false);
  await denops.call("nvim_buf_set_option", bufferId, "buflisted", false);

  // Initialize buffer with empty lines and input line
  const initialLine = prompt + initialQuery;
  await denops.call(
    "nvim_buf_set_lines",
    bufferId,
    0,
    -1,
    false,
    [initialLine],
  );

  // Create debounced query change handler
  const debouncedOnQueryChange = onQueryChange
    ? debounce((...args: unknown[]) => {
        const query = args[0] as string;
        // Call async function without awaiting in debounce
        const result = onQueryChange(query);
        if (result && typeof result.catch === 'function') {
          result.catch((error: unknown) => {
            logDebug("Error in onQueryChange callback:", error);
          });
        }
      }, debounceMs)
    : null;

  // Set up autocmd to monitor buffer changes
  if (debouncedOnQueryChange) {
    const augroup = `seeker_prompt_${bufferId}`;

    // Create autocmd group
    await denops.cmd(`augroup ${augroup}`);
    await denops.cmd("autocmd!");

    // TextChangedI: fires when text changes in insert mode
    await denops.cmd(
      `autocmd TextChangedI <buffer=${bufferId}> call denops#notify('${denops.name}', 'promptBufferChanged', [${bufferId}])`
    );

    // Clean up autocmd when buffer is deleted
    await denops.cmd(
      `autocmd BufDelete <buffer=${bufferId}> autocmd! ${augroup}`
    );

    await denops.cmd("augroup END");

    // Store the callback in a global map so the denops handler can access it
    if (!promptBufferCallbacks.has(bufferId)) {
      promptBufferCallbacks.set(bufferId, debouncedOnQueryChange);
    }
  }

  // Store the prompt prefix so we can extract the query later
  if (!promptPrefixes.has(bufferId)) {
    promptPrefixes.set(bufferId, prompt);
  }

  logDebug("Prompt buffer created:", { bufferId });

  return {
    bufferId,
    query: initialQuery,
    active: true,
  };
}

/**
 * Gets the current query text from prompt buffer
 *
 * Extracts the user's input from the last line, removing the prompt prefix.
 *
 * @param denops - Denops instance
 * @param bufferId - Buffer ID
 * @returns Current query text
 */
export async function getPromptText(
  denops: Denops,
  bufferId: number,
): Promise<string> {
  try {
    // Get all lines from buffer
    const lines = await denops.call(
      "nvim_buf_get_lines",
      bufferId,
      0,
      -1,
      false,
    ) as string[];

    if (lines.length === 0) {
      return "";
    }

    // Get the last line (input line)
    const lastLine = lines[lines.length - 1] || "";

    // Remove the prompt prefix
    const prompt = promptPrefixes.get(bufferId) || "> ";
    if (lastLine.startsWith(prompt)) {
      return lastLine.substring(prompt.length);
    }

    return lastLine;
  } catch (error) {
    logDebug("Error getting prompt text:", error);
    return "";
  }
}

/**
 * Sets the query text in the last line (input line)
 *
 * Replaces the last line with prompt prefix + query.
 *
 * @param denops - Denops instance
 * @param bufferId - Buffer ID
 * @param query - Query text to set
 */
export async function setPromptText(
  denops: Denops,
  bufferId: number,
  query: string,
): Promise<void> {
  try {
    // Get all lines
    const lines = await denops.call(
      "nvim_buf_get_lines",
      bufferId,
      0,
      -1,
      false,
    ) as string[];

    // Get prompt prefix
    const prompt = promptPrefixes.get(bufferId) || "> ";

    // Replace last line with prompt + query
    const lastLineIndex = Math.max(0, lines.length - 1);
    lines[lastLineIndex] = prompt + query;

    await denops.call(
      "nvim_buf_set_lines",
      bufferId,
      0,
      -1,
      false,
      lines,
    );

    logDebug("Set prompt text:", query);
  } catch (error) {
    logDebug("Error setting prompt text:", error);
  }
}

/**
 * Closes and cleans up prompt buffer
 *
 * @param denops - Denops instance
 * @param promptBuffer - PromptBuffer instance
 */
export async function closePromptBuffer(
  denops: Denops,
  promptBuffer: PromptBuffer,
): Promise<void> {
  if (!promptBuffer.active) {
    return;
  }

  logDebug("Closing prompt buffer:", promptBuffer.bufferId);

  try {
    // Remove callback and prompt prefix from global maps
    promptBufferCallbacks.delete(promptBuffer.bufferId);
    promptPrefixes.delete(promptBuffer.bufferId);

    // Delete buffer (this will also trigger BufDelete autocmd cleanup)
    const bufExists = await denops.call(
      "nvim_buf_is_valid",
      promptBuffer.bufferId,
    ) as boolean;

    if (bufExists) {
      await denops.call("nvim_buf_delete", promptBuffer.bufferId, {
        force: true,
      });
    }

    promptBuffer.active = false;
    logDebug("Prompt buffer closed successfully");
  } catch (error) {
    logDebug("Error closing prompt buffer:", error);
    // Don't throw - best effort cleanup
  }
}

/**
 * Checks if prompt buffer is valid
 *
 * @param denops - Denops instance
 * @param promptBuffer - PromptBuffer instance
 * @returns true if buffer is valid
 */
export async function isPromptBufferValid(
  denops: Denops,
  promptBuffer: PromptBuffer,
): Promise<boolean> {
  if (!promptBuffer.active) {
    return false;
  }

  try {
    const isValid = await denops.call(
      "nvim_buf_is_valid",
      promptBuffer.bufferId,
    ) as boolean;
    return isValid;
  } catch {
    return false;
  }
}

/**
 * Updates prompt buffer query
 *
 * @param promptBuffer - PromptBuffer instance
 * @param query - New query text
 */
export function updatePromptBufferQuery(
  promptBuffer: PromptBuffer,
  query: string,
): void {
  promptBuffer.query = query;
}
