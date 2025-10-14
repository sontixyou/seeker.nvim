/**
 * External Tool Wrappers
 *
 * Provides wrappers for:
 * - Git command (ls-files, repository checks)
 * - Ripgrep command (search, streaming, JSON parsing)
 * - Command execution utilities
 */

import { join } from "jsr:@std/path@^1.0.0";
import type { SearchResult, Match } from "../types/index.ts";

/**
 * Options for git ls-files
 */
export interface GitListFilesOptions {
  /** Show untracked files */
  showUntracked?: boolean;
  /** Show ignored files */
  showIgnored?: boolean;
  /** Working directory */
  cwd?: string;
}

/**
 * Options for ripgrep search
 */
export interface RipgrepSearchOptions {
  /** Case sensitive search */
  caseSensitive?: boolean;
  /** Working directory */
  cwd?: string;
  /** Maximum file size in bytes (default: 10MB) */
  maxFileSize?: number;
  /** Include hidden files */
  hidden?: boolean;
  /** Respect .gitignore (default: true) */
  respectGitignore?: boolean;
}

/**
 * Options for ripgrep file listing
 */
export interface RipgrepListFilesOptions {
  /** Include hidden files */
  hidden?: boolean;
  /** Working directory */
  cwd?: string;
}

/**
 * Ripgrep JSON match event structure
 */
interface RipgrepMatchEvent {
  type: "match";
  data: {
    path: { text: string };
    lines: { text: string };
    line_number: number;
    submatches: Array<{
      match: { text: string };
      start: number;
      end: number;
    }>;
  };
}

/**
 * Ripgrep JSON event (match or end)
 */
type RipgrepEvent = RipgrepMatchEvent | { type: "end" | "begin" | "context" };

// ============================================================================
// Git Command Wrapper (T025)
// ============================================================================

/**
 * Checks if git is available
 */
let gitAvailableCache: boolean | null = null;

export async function isGitAvailable(): Promise<boolean> {
  if (gitAvailableCache !== null) {
    return gitAvailableCache;
  }

  try {
    const cmd = new Deno.Command("git", {
      args: ["--version"],
      stdout: "null",
      stderr: "null",
    });
    const { code } = await cmd.output();
    gitAvailableCache = code === 0;
    return gitAvailableCache;
  } catch {
    gitAvailableCache = false;
    return false;
  }
}

/**
 * Checks if a directory is a git repository
 */
export async function isGitRepository(cwd: string): Promise<boolean> {
  try {
    const cmd = new Deno.Command("git", {
      args: ["rev-parse", "--git-dir"],
      cwd,
      stdout: "null",
      stderr: "null",
    });
    const { code } = await cmd.output();
    return code === 0;
  } catch {
    return false;
  }
}

/**
 * Lists git-tracked files
 */
export async function gitListFiles(
  options: GitListFilesOptions = {},
): Promise<string[]> {
  const { showUntracked, showIgnored, cwd } = options;

  // Check git availability
  if (!(await isGitAvailable())) {
    throw new Error(
      "Git is not available. Please install git to use git_files picker.",
    );
  }

  // Check if in git repository
  const cwdPath = cwd || Deno.cwd();
  if (!(await isGitRepository(cwdPath))) {
    throw new Error(
      `Not a git repository: ${cwdPath}. Use find_files instead.`,
    );
  }

  // Build git ls-files command
  const args = ["ls-files"];

  if (showUntracked) {
    args.push("--others", "--exclude-standard");
  }

  if (showIgnored) {
    args.push("--ignored", "--exclude-standard");
  }

  // Execute command
  try {
    const cmd = new Deno.Command("git", {
      args,
      cwd: cwdPath,
      stdout: "piped",
      stderr: "piped",
    });

    const { code, stdout, stderr } = await cmd.output();

    if (code !== 0) {
      const errorMsg = new TextDecoder().decode(stderr);
      throw new Error(`Git command failed: ${errorMsg}`);
    }

    const output = new TextDecoder().decode(stdout);
    return output
      .trim()
      .split("\n")
      .filter((line) => line.length > 0);
  } catch (error) {
    if (error instanceof Deno.errors.PermissionDenied) {
      throw new Error(
        `Permission denied accessing git repository: ${cwdPath}`,
      );
    }
    throw error;
  }
}

// ============================================================================
// Ripgrep Command Wrapper (T026)
// ============================================================================

/**
 * Checks if ripgrep is available
 */
let ripgrepAvailableCache: boolean | null = null;

export async function isRipgrepAvailable(): Promise<boolean> {
  if (ripgrepAvailableCache !== null) {
    return ripgrepAvailableCache;
  }

  try {
    const cmd = new Deno.Command("rg", {
      args: ["--version"],
      stdout: "null",
      stderr: "null",
    });
    const { code } = await cmd.output();
    ripgrepAvailableCache = code === 0;
    return ripgrepAvailableCache;
  } catch {
    ripgrepAvailableCache = false;
    return false;
  }
}

/**
 * Parses a single line of ripgrep JSON output
 */
export function parseRipgrepJson(jsonLine: string): SearchResult | null {
  try {
    const event: RipgrepEvent = JSON.parse(jsonLine);

    // Only process match events
    if (event.type !== "match") {
      return null;
    }

    const matchEvent = event as RipgrepMatchEvent;
    const { path, lines, line_number, submatches } = matchEvent.data;

    // Extract matches
    const matches: Match[] = submatches.map((submatch) => ({
      text: submatch.match.text,
      start: submatch.start,
      end: submatch.end,
    }));

    // Build SearchResult
    const relativePath = path.text;
    const result: SearchResult = {
      path: relativePath,
      absolutePath: relativePath, // Will be resolved by caller if needed
      lineNumber: line_number,
      lineText: lines.text,
      matches,
    };

    return result;
  } catch {
    // Malformed JSON, skip this line
    return null;
  }
}

/**
 * Executes ripgrep search and returns all results
 */
export async function ripgrepSearch(
  query: string,
  options: RipgrepSearchOptions = {},
): Promise<SearchResult[]> {
  const {
    caseSensitive,
    cwd,
    maxFileSize = 10485760, // 10MB default
    hidden,
    respectGitignore = true,
  } = options;

  // Check ripgrep availability
  if (!(await isRipgrepAvailable())) {
    throw new Error(
      "Ripgrep is not available. Please install ripgrep (rg) to use grep features.",
    );
  }

  // Build ripgrep command
  const args = ["--json"];

  if (caseSensitive) {
    args.push("--case-sensitive");
  } else {
    args.push("--ignore-case");
  }

  if (hidden) {
    args.push("--hidden");
  }

  if (!respectGitignore) {
    args.push("--no-ignore");
  }

  // Max file size (convert bytes to human readable for rg)
  const maxFileSizeMB = Math.ceil(maxFileSize / (1024 * 1024));
  args.push("--max-filesize", `${maxFileSizeMB}M`);

  // Add query
  args.push(query);

  // Execute command
  const cwdPath = cwd || Deno.cwd();

  try {
    const cmd = new Deno.Command("rg", {
      args,
      cwd: cwdPath,
      stdout: "piped",
      stderr: "piped",
    });

    const { code, stdout, stderr } = await cmd.output();

    // Code 1 means no matches found (not an error)
    if (code !== 0 && code !== 1) {
      const errorMsg = new TextDecoder().decode(stderr);
      throw new Error(`Ripgrep failed: ${errorMsg}`);
    }

    const output = new TextDecoder().decode(stdout);
    const lines = output.trim().split("\n").filter((line) => line.length > 0);

    // Parse JSON lines
    const results: SearchResult[] = [];
    for (const line of lines) {
      const result = parseRipgrepJson(line);
      if (result) {
        // Resolve absolute path
        result.absolutePath = join(cwdPath, result.path);
        results.push(result);
      }
    }

    return results;
  } catch (error) {
    if (error instanceof Deno.errors.NotFound) {
      throw new Error(`Directory not found: ${cwdPath}`);
    }
    if (error instanceof Deno.errors.PermissionDenied) {
      throw new Error(`Permission denied accessing directory: ${cwdPath}`);
    }
    throw error;
  }
}

/**
 * Callback for streaming ripgrep results
 */
export type RipgrepStreamCallback = (result: SearchResult) => void;

/**
 * Streaming ripgrep search
 *
 * Returns a controller object that allows cancellation
 */
export interface RipgrepStreamController {
  /** Cancels the search */
  cancel: () => void;
  /** Promise that resolves when search completes */
  done: Promise<void>;
}

export async function ripgrepStreamSearch(
  query: string,
  callback: RipgrepStreamCallback,
  options: RipgrepSearchOptions = {},
): Promise<RipgrepStreamController> {
  const {
    caseSensitive,
    cwd,
    maxFileSize = 10485760,
    hidden,
    respectGitignore = true,
  } = options;

  // Check ripgrep availability
  if (!(await isRipgrepAvailable())) {
    throw new Error(
      "Ripgrep is not available. Please install ripgrep (rg) to use grep features.",
    );
  }

  // Build ripgrep command
  const args = ["--json"];

  if (caseSensitive) {
    args.push("--case-sensitive");
  } else {
    args.push("--ignore-case");
  }

  if (hidden) {
    args.push("--hidden");
  }

  if (!respectGitignore) {
    args.push("--no-ignore");
  }

  const maxFileSizeMB = Math.ceil(maxFileSize / (1024 * 1024));
  args.push("--max-filesize", `${maxFileSizeMB}M`);

  args.push(query);

  const cwdPath = cwd || Deno.cwd();

  // Start process
  const cmd = new Deno.Command("rg", {
    args,
    cwd: cwdPath,
    stdout: "piped",
    stderr: "piped",
  });

  const process = cmd.spawn();
  let cancelled = false;

  // Controller for cancellation
  const controller: RipgrepStreamController = {
    cancel: () => {
      cancelled = true;
      try {
        process.kill("SIGTERM");
      } catch {
        // Process might already be finished
      }
    },
    done: Promise.resolve(), // Will be reassigned below
  };

  // Read stdout line by line
  const donePromise = (async () => {
    try {
      const decoder = new TextDecoder();
      const reader = process.stdout.getReader();
      let buffer = "";

      while (!cancelled) {
        const { done, value } = await reader.read();

        if (done) break;

        buffer += decoder.decode(value, { stream: true });

        // Process complete lines
        const lines = buffer.split("\n");
        buffer = lines.pop() || ""; // Keep incomplete line in buffer

        for (const line of lines) {
          if (line.trim().length === 0) continue;

          const result = parseRipgrepJson(line);
          if (result && !cancelled) {
            result.absolutePath = join(cwdPath, result.path);
            callback(result);
          }
        }
      }

      // Process remaining buffer
      if (buffer.trim().length > 0 && !cancelled) {
        const result = parseRipgrepJson(buffer);
        if (result) {
          result.absolutePath = join(cwdPath, result.path);
          callback(result);
        }
      }

      // Wait for process to finish
      await process.status;
    } catch (error) {
      if (!cancelled) {
        throw error;
      }
    } finally {
      // Clean up
      try {
        process.kill("SIGTERM");
      } catch {
        // Already terminated
      }
    }
  })();

  controller.done = donePromise;

  return controller;
}

/**
 * Lists files using ripgrep --files
 */
export async function ripgrepListFiles(
  options: RipgrepListFilesOptions = {},
): Promise<string[]> {
  const { hidden, cwd } = options;

  // Check ripgrep availability
  if (!(await isRipgrepAvailable())) {
    throw new Error(
      "Ripgrep is not available. Please install ripgrep (rg) to use this feature.",
    );
  }

  const args = ["--files"];

  if (hidden) {
    args.push("--hidden");
  }

  const cwdPath = cwd || Deno.cwd();

  try {
    const cmd = new Deno.Command("rg", {
      args,
      cwd: cwdPath,
      stdout: "piped",
      stderr: "piped",
    });

    const { code, stdout, stderr } = await cmd.output();

    if (code !== 0) {
      const errorMsg = new TextDecoder().decode(stderr);
      throw new Error(`Ripgrep failed: ${errorMsg}`);
    }

    const output = new TextDecoder().decode(stdout);
    return output
      .trim()
      .split("\n")
      .filter((line) => line.length > 0);
  } catch (error) {
    if (error instanceof Deno.errors.NotFound) {
      throw new Error(`Directory not found: ${cwdPath}`);
    }
    if (error instanceof Deno.errors.PermissionDenied) {
      throw new Error(`Permission denied accessing directory: ${cwdPath}`);
    }
    throw error;
  }
}

// ============================================================================
// Command Execution Utilities
// ============================================================================

/**
 * Options for command execution
 */
export interface ExecuteCommandOptions {
  /** Working directory */
  cwd?: string;
  /** Timeout in milliseconds */
  timeout?: number;
  /** Environment variables */
  env?: Record<string, string>;
}

/**
 * Result of command execution
 */
export interface ExecuteCommandResult {
  /** Exit code */
  code: number;
  /** Standard output */
  stdout: string;
  /** Standard error */
  stderr: string;
}

/**
 * Executes a command with options
 */
export async function executeCommand(
  command: string,
  args: string[],
  options: ExecuteCommandOptions = {},
): Promise<ExecuteCommandResult> {
  const { cwd, timeout, env } = options;

  try {
    const cmd = new Deno.Command(command, {
      args,
      cwd,
      env,
      stdout: "piped",
      stderr: "piped",
    });

    let timeoutId: number | undefined;
    const process = cmd.spawn();

    // Set up timeout if specified
    if (timeout) {
      timeoutId = setTimeout(() => {
        try {
          process.kill("SIGTERM");
        } catch {
          // Process might already be finished
        }
      }, timeout);
    }

    const { code, stdout, stderr } = await process.output();

    // Clear timeout
    if (timeoutId !== undefined) {
      clearTimeout(timeoutId);
    }

    return {
      code,
      stdout: new TextDecoder().decode(stdout),
      stderr: new TextDecoder().decode(stderr),
    };
  } catch (error) {
    if (error instanceof Deno.errors.NotFound) {
      throw new Error(`Command not found: ${command}`);
    }
    throw error;
  }
}
