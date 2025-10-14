/**
 * Seeker - Neovim Fuzzy Finder Plugin
 * Main entry point for denops plugin
 *
 * This file provides the denops dispatcher that connects Vim/Neovim
 * commands to the picker implementations.
 */

import type { Entrypoint } from "@denops/std";
import { findFiles } from "./pickers/find_files.ts";
import { gitFiles } from "./pickers/git_files.ts";
import { grepString } from "./pickers/grep_string.ts";
import { liveGrep } from "./pickers/live_grep.ts";
import { handlePromptBufferChanged } from "./ui/prompt_buffer.ts";
import type {
  FindFilesOptions,
  GitFilesOptions,
  GrepStringOptions,
  LiveGrepOptions,
} from "./types/index.ts";
import { handleError, logDebug } from "./utils/error_handler.ts";

/**
 * Main entry point for Seeker denops plugin
 *
 * Registers dispatcher methods for all 4 picker types:
 * - findFiles: File search with .gitignore support
 * - gitFiles: Git-tracked files only
 * - grepString: Search word under cursor
 * - liveGrep: Real-time incremental search
 */
export const main: Entrypoint = (denops) => {
  // Register dispatcher methods
  denops.dispatcher = {
    /**
     * Find files picker
     * Lists and fuzzy searches all files in current directory
     *
     * @param options - FindFilesOptions or empty object
     */
    async findFiles(options: unknown = {}): Promise<void> {
      try {
        logDebug("findFiles called with options:", options);

        // Validate and cast options
        const pickerOptions = (options || {}) as FindFilesOptions;

        // Invoke picker
        await findFiles(denops, pickerOptions);
      } catch (error) {
        await handleError(denops, "Find Files", error);
      }
    },

    /**
     * Git files picker
     * Lists and fuzzy searches Git-tracked files only
     *
     * @param options - GitFilesOptions or empty object
     */
    async gitFiles(options: unknown = {}): Promise<void> {
      try {
        logDebug("gitFiles called with options:", options);

        // Validate and cast options
        const pickerOptions = (options || {}) as GitFilesOptions;

        // Invoke picker
        await gitFiles(denops, pickerOptions);
      } catch (error) {
        await handleError(denops, "Git Files", error);
      }
    },

    /**
     * Grep string picker
     * Searches for word under cursor or selection
     *
     * @param options - GrepStringOptions or empty object
     */
    async grepString(options: unknown = {}): Promise<void> {
      try {
        logDebug("grepString called with options:", options);

        // Validate and cast options
        const pickerOptions = (options || {}) as GrepStringOptions;

        // Invoke picker
        await grepString(denops, pickerOptions);
      } catch (error) {
        await handleError(denops, "Grep String", error);
      }
    },

    /**
     * Live grep picker
     * Real-time incremental text search
     *
     * @param options - LiveGrepOptions or empty object
     */
    async liveGrep(options: unknown = {}): Promise<void> {
      try {
        logDebug("liveGrep called with options:", options);

        // Validate and cast options
        const pickerOptions = (options || {}) as LiveGrepOptions;

        // Invoke picker
        await liveGrep(denops, pickerOptions);
      } catch (error) {
        await handleError(denops, "Live Grep", error);
      }
    },

    /**
     * Internal handler for prompt buffer changes
     * Called by autocmd when TextChangedI event fires
     *
     * @param bufferId - Buffer ID
     */
    async promptBufferChanged(bufferId: unknown): Promise<void> {
      try {
        if (typeof bufferId !== "number") {
          logDebug("Invalid bufferId for promptBufferChanged:", bufferId);
          return;
        }

        await handlePromptBufferChanged(denops, bufferId);
      } catch (error) {
        logDebug("Error in promptBufferChanged handler:", error);
      }
    },
  };

  // Log successful initialization
  logDebug("Seeker plugin loaded successfully");
  console.log("Seeker: Fuzzy finder plugin initialized");
};
