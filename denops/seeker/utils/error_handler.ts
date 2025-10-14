/**
 * Error Handler and Logging Utilities
 *
 * Provides centralized error handling and logging for the Seeker plugin.
 * - Handles errors gracefully without crashing Neovim
 * - Displays clear error messages to users
 * - Provides debug logging capabilities
 */

import type { Denops } from "jsr:@denops/std@^7.0.0";

/**
 * Log levels for debugging
 */
export enum LogLevel {
  DEBUG = 0,
  INFO = 1,
  WARN = 2,
  ERROR = 3,
}

/**
 * Current log level (can be configured)
 * Default: INFO (only show info, warn, and error messages)
 */
let currentLogLevel: LogLevel = LogLevel.INFO;

/**
 * Sets the current log level
 *
 * @param level - The log level to set
 */
export function setLogLevel(level: LogLevel): void {
  currentLogLevel = level;
}

/**
 * Gets the current log level
 *
 * @returns The current log level
 */
export function getLogLevel(): LogLevel {
  return currentLogLevel;
}

/**
 * Formats an error message with context
 *
 * @param context - Context string (e.g., "Find Files", "Git Files")
 * @param error - The error object or message
 * @returns Formatted error message
 */
function formatErrorMessage(context: string, error: unknown): string {
  const message = error instanceof Error ? error.message : String(error);
  return `[Seeker: ${context}] ${message}`;
}

/**
 * Extracts a user-friendly error message from an error object
 *
 * @param error - The error to extract the message from
 * @returns User-friendly error message
 */
function getUserFriendlyMessage(error: unknown): string {
  if (error instanceof Error) {
    // Check for common error patterns and provide helpful messages
    const message = error.message;

    // Git-related errors
    if (message.includes("git") && message.includes("not found")) {
      return "Git is not installed. Please install git to use the git_files picker.";
    }
    if (message.includes("not a git repository")) {
      return "Not in a git repository. Use find_files instead or navigate to a git repository.";
    }

    // Ripgrep-related errors
    if (message.includes("ripgrep") || message.includes("rg")) {
      if (message.includes("not found") || message.includes("not available")) {
        return "Ripgrep is not installed. Please install ripgrep (rg) to use grep features.";
      }
    }

    // File system errors
    if (message.includes("ENOENT")) {
      return "File or directory not found.";
    }
    if (message.includes("EACCES") || message.includes("Permission denied")) {
      return "Permission denied. Check file/directory permissions.";
    }

    // Default to the original message
    return message;
  }

  return String(error);
}

/**
 * Handles an error by displaying it to the user
 *
 * This function:
 * 1. Formats the error message with context
 * 2. Displays it to the user via Neovim's error message
 * 3. Logs the full error for debugging
 *
 * @param denops - Denops instance
 * @param context - Context string (e.g., "Find Files")
 * @param error - The error to handle
 */
export async function handleError(
  denops: Denops,
  context: string,
  error: unknown,
): Promise<void> {
  // Format error message
  const formattedMessage = formatErrorMessage(context, error);

  // Get user-friendly message
  const userMessage = getUserFriendlyMessage(error);

  // Log the full error for debugging
  logError(formattedMessage, error);

  // Display user-friendly message to user
  try {
    await denops.call("nvim_err_writeln", `${context} Error: ${userMessage}`);
  } catch (displayError) {
    // Fallback if nvim_err_writeln fails
    console.error("Failed to display error:", displayError);
    console.error("Original error:", formattedMessage);
  }
}

/**
 * Logs a debug message
 *
 * Debug messages are only shown when log level is DEBUG
 *
 * @param message - The message to log
 * @param data - Optional data to log
 */
export function logDebug(message: string, data?: unknown): void {
  if (currentLogLevel <= LogLevel.DEBUG) {
    if (data !== undefined) {
      console.debug(`[Seeker:DEBUG] ${message}`, data);
    } else {
      console.debug(`[Seeker:DEBUG] ${message}`);
    }
  }
}

/**
 * Logs an info message
 *
 * Info messages are shown when log level is INFO or lower
 *
 * @param message - The message to log
 * @param data - Optional data to log
 */
export function logInfo(message: string, data?: unknown): void {
  if (currentLogLevel <= LogLevel.INFO) {
    if (data !== undefined) {
      console.info(`[Seeker:INFO] ${message}`, data);
    } else {
      console.info(`[Seeker:INFO] ${message}`);
    }
  }
}

/**
 * Logs a warning message
 *
 * Warning messages are shown when log level is WARN or lower
 *
 * @param message - The message to log
 * @param data - Optional data to log
 */
export function logWarn(message: string, data?: unknown): void {
  if (currentLogLevel <= LogLevel.WARN) {
    if (data !== undefined) {
      console.warn(`[Seeker:WARN] ${message}`, data);
    } else {
      console.warn(`[Seeker:WARN] ${message}`);
    }
  }
}

/**
 * Logs an error message
 *
 * Error messages are always shown (cannot be disabled)
 *
 * @param message - The message to log
 * @param error - Optional error object
 */
export function logError(message: string, error?: unknown): void {
  if (currentLogLevel <= LogLevel.ERROR) {
    if (error !== undefined) {
      if (error instanceof Error) {
        console.error(`[Seeker:ERROR] ${message}`, {
          message: error.message,
          stack: error.stack,
        });
      } else {
        console.error(`[Seeker:ERROR] ${message}`, error);
      }
    } else {
      console.error(`[Seeker:ERROR] ${message}`);
    }
  }
}

/**
 * Creates a timed operation logger
 *
 * Useful for performance monitoring and debugging
 *
 * @param operationName - Name of the operation
 * @returns Object with start time and complete function
 */
export function createTimedOperation(operationName: string): {
  complete: () => void;
} {
  const startTime = performance.now();
  logDebug(`Starting operation: ${operationName}`);

  return {
    complete: () => {
      const endTime = performance.now();
      const duration = endTime - startTime;
      logDebug(`Completed operation: ${operationName} (${duration.toFixed(2)}ms)`);
    },
  };
}

/**
 * Wraps an async function with error handling
 *
 * @param context - Context string for error messages
 * @param fn - The async function to wrap
 * @returns Wrapped function that handles errors
 */
export function withErrorHandling<T extends unknown[], R>(
  context: string,
  fn: (...args: T) => Promise<R>,
): (...args: T) => Promise<R | undefined> {
  return async (...args: T): Promise<R | undefined> => {
    try {
      return await fn(...args);
    } catch (error) {
      logError(`Error in ${context}:`, error);
      throw error; // Re-throw so caller can handle if needed
    }
  };
}

/**
 * Asserts that a condition is true, throws an error otherwise
 *
 * @param condition - The condition to check
 * @param message - Error message if condition is false
 */
export function assert(condition: boolean, message: string): asserts condition {
  if (!condition) {
    throw new Error(`Assertion failed: ${message}`);
  }
}

/**
 * Type guard to check if a value is an Error
 *
 * @param value - The value to check
 * @returns True if value is an Error
 */
export function isError(value: unknown): value is Error {
  return value instanceof Error;
}
