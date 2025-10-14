/**
 * File System Utilities
 *
 * Provides utilities for:
 * - .gitignore parsing and filtering
 * - File discovery (with ripgrep fallback)
 * - Binary file detection
 * - File size checking
 */

import ignoreModule from "npm:ignore@^5.3.2";
import { join, relative } from "jsr:@std/path@^1.0.0";
import { walk } from "jsr:@std/fs@^1.0.0";
import type { FileDiscoveryOptions } from "../types/index.ts";

// Type for ignore instance
interface IgnoreInstance {
  add(patterns: string | readonly string[]): IgnoreInstance;
  ignores(pathname: string): boolean;
  filter(pathnames: readonly string[]): string[];
}

/**
 * GitIgnore filter
 */
export class GitIgnoreFilter {
  private ig: IgnoreInstance;

  constructor(_cwd: string) {
    // Call the default export as a function
    // deno-lint-ignore no-explicit-any
    this.ig = (ignoreModule as any).default() as IgnoreInstance;
  }

  /**
   * Adds patterns from a .gitignore file
   */
  addFromFile(gitignorePath: string): void {
    try {
      const content = Deno.readTextFileSync(gitignorePath);
      this.addPatterns(content);
    } catch (error) {
      // Silently ignore if .gitignore doesn't exist
      if (!(error instanceof Deno.errors.NotFound)) {
        console.error(`Error reading .gitignore at ${gitignorePath}:`, error);
      }
    }
  }

  /**
   * Adds patterns from string content
   */
  addPatterns(patterns: string): void {
    this.ig.add(patterns);
  }

  /**
   * Checks if a path should be ignored
   *
   * @param path - Path relative to cwd
   * @returns true if path should be ignored
   */
  ignores(path: string): boolean {
    return this.ig.ignores(path);
  }

  /**
   * Filters an array of paths
   *
   * @param paths - Array of relative paths
   * @returns Filtered array (non-ignored paths)
   */
  filter(paths: string[]): string[] {
    return paths.filter((path) => !this.ignores(path));
  }
}

/**
 * Builds a GitIgnore filter from a directory
 *
 * Scans for .gitignore files in the directory tree and creates a combined filter
 */
export async function buildGitIgnoreFilter(
  rootDir: string,
): Promise<GitIgnoreFilter> {
  const filter = new GitIgnoreFilter(rootDir);

  // Add root .gitignore
  const rootGitignore = join(rootDir, ".gitignore");
  filter.addFromFile(rootGitignore);

  // Walk directory tree to find nested .gitignore files
  try {
    for await (
      const entry of walk(rootDir, {
        maxDepth: 10,
        skip: [/\.git$/, /node_modules/],
        includeDirs: false,
        match: [/\.gitignore$/],
      })
    ) {
      if (entry.path !== rootGitignore) {
        // Calculate relative base for this .gitignore
        const gitignoreDir = entry.path.substring(
          0,
          entry.path.lastIndexOf("/"),
        );
        const relativeBase = relative(rootDir, gitignoreDir);

        // Read and adjust patterns
        try {
          const content = await Deno.readTextFile(entry.path);
          const adjustedPatterns = content
            .split("\n")
            .map((line) => {
              line = line.trim();
              if (!line || line.startsWith("#")) {
                return line; // Keep comments and empty lines
              }
              // Prepend relative path to pattern
              return relativeBase ? join(relativeBase, line) : line;
            })
            .join("\n");

          filter.addPatterns(adjustedPatterns);
        } catch (error) {
          console.error(`Error reading .gitignore at ${entry.path}:`, error);
        }
      }
    }
  } catch (error) {
    console.error("Error walking directory for .gitignore files:", error);
  }

  return filter;
}

/**
 * Discovers files in a directory
 *
 * Uses ripgrep --files if available, falls back to Deno.readDir
 */
export async function discoverFiles(
  options: FileDiscoveryOptions,
): Promise<string[]> {
  // Try ripgrep first for performance
  if (await isRipgrepAvailable()) {
    try {
      return await discoverFilesWithRipgrep(options);
    } catch (error) {
      console.warn("Ripgrep file discovery failed, falling back to Deno:", error);
      // Fall through to Deno implementation
    }
  }

  // Fallback: Use Deno.readDir
  return await discoverFilesWithDeno(options);
}

/**
 * Discovers files using ripgrep --files
 */
async function discoverFilesWithRipgrep(
  options: FileDiscoveryOptions,
): Promise<string[]> {
  const { cwd, respectGitignore, hidden } = options;

  const args = ["--files"];

  if (hidden) {
    args.push("--hidden");
  }

  if (!respectGitignore) {
    args.push("--no-ignore");
  }

  const cmd = new Deno.Command("rg", {
    args,
    cwd,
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
}

/**
 * Discovers files using Deno.readDir (recursive walk)
 */
async function discoverFilesWithDeno(
  options: FileDiscoveryOptions,
): Promise<string[]> {
  const { cwd, respectGitignore, hidden, maxDepth } = options;

  const files: string[] = [];

  // Build gitignore filter if needed
  const gitignoreFilter = respectGitignore
    ? await buildGitIgnoreFilter(cwd)
    : null;

  // Walk directory
  for await (
    const entry of walk(cwd, {
      maxDepth: maxDepth || Infinity,
      includeDirs: false,
      includeFiles: true,
      includeSymlinks: false,
      skip: hidden ? undefined : [/^\./], // Skip hidden files if not requested
    })
  ) {
    const relativePath = relative(cwd, entry.path);

    // Check gitignore
    if (gitignoreFilter && gitignoreFilter.ignores(relativePath)) {
      continue;
    }

    files.push(relativePath);
  }

  return files;
}

/**
 * Checks if ripgrep is available
 */
let ripgrepAvailableCache: boolean | null = null;

async function isRipgrepAvailable(): Promise<boolean> {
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
 * Binary file extensions
 */
const BINARY_EXTENSIONS = new Set([
  // Images
  ".png",
  ".jpg",
  ".jpeg",
  ".gif",
  ".bmp",
  ".ico",
  ".webp",
  ".svg",
  ".tiff",
  // Videos
  ".mp4",
  ".avi",
  ".mov",
  ".wmv",
  ".flv",
  ".mkv",
  // Audio
  ".mp3",
  ".wav",
  ".ogg",
  ".flac",
  ".aac",
  ".m4a",
  // Archives
  ".zip",
  ".tar",
  ".gz",
  ".bz2",
  ".7z",
  ".rar",
  ".jar",
  // Executables
  ".exe",
  ".dll",
  ".so",
  ".dylib",
  ".bin",
  ".out",
  // Documents
  ".pdf",
  ".doc",
  ".docx",
  ".xls",
  ".xlsx",
  ".ppt",
  ".pptx",
  // Fonts
  ".ttf",
  ".otf",
  ".woff",
  ".woff2",
  ".eot",
  // Other
  ".pyc",
  ".class",
  ".o",
  ".a",
  ".lib",
  ".sqlite",
  ".db",
]);

/**
 * Checks if a file is binary based on extension
 */
export function isBinaryByExtension(path: string): boolean {
  const ext = path.substring(path.lastIndexOf(".")).toLowerCase();
  return BINARY_EXTENSIONS.has(ext);
}

/**
 * Checks if a file is binary by reading its content
 *
 * Reads the first 8KB and checks for null bytes
 */
export async function isBinaryByContent(path: string): Promise<boolean> {
  try {
    const file = await Deno.open(path, { read: true });
    const buffer = new Uint8Array(8192); // Read first 8KB
    const bytesRead = await file.read(buffer);
    file.close();

    if (bytesRead === null || bytesRead === 0) {
      return false; // Empty file is not binary
    }

    // Check for null bytes (common indicator of binary files)
    for (let i = 0; i < bytesRead; i++) {
      if (buffer[i] === 0) {
        return true;
      }
    }

    return false;
  } catch {
    // If we can't read the file, assume it's not binary
    return false;
  }
}

/**
 * Checks if a file is binary
 *
 * First checks extension, then content if unknown
 */
export async function isBinaryFile(path: string): Promise<boolean> {
  // Check extension first (fast)
  if (isBinaryByExtension(path)) {
    return true;
  }

  // Check content for unknown extensions
  return await isBinaryByContent(path);
}

/**
 * Gets file size in bytes
 */
export async function getFileSize(path: string): Promise<number> {
  try {
    const stat = await Deno.stat(path);
    return stat.size;
  } catch {
    return 0;
  }
}

/**
 * Checks if file exceeds size limit
 *
 * @param path - File path
 * @param maxSize - Maximum size in bytes
 * @returns true if file is larger than maxSize
 */
export async function isFileTooLarge(
  path: string,
  maxSize: number,
): Promise<boolean> {
  const size = await getFileSize(path);
  return size > maxSize;
}

/**
 * Normalizes a file path
 */
export function normalizePath(path: string): string {
  // Remove redundant parts like /path/to/../file -> /path/file
  return path.replace(/\/\.\.\//g, "/").replace(/\/\.\//g, "/");
}

/**
 * Converts absolute path to relative path
 */
export function toRelativePath(basePath: string, absolutePath: string): string {
  return relative(basePath, absolutePath);
}

/**
 * Checks if a path is valid
 */
export function isValidPath(path: string): boolean {
  return path !== null && path !== undefined && path.trim().length > 0;
}

/**
 * Gets absolute path
 */
export function getAbsolutePath(basePath: string, relativePath: string): string {
  if (relativePath.startsWith("/")) {
    return relativePath;
  }
  return join(basePath, relativePath);
}

/**
 * Checks if directory exists
 */
export async function directoryExists(path: string): Promise<boolean> {
  try {
    const stat = await Deno.stat(path);
    return stat.isDirectory;
  } catch {
    return false;
  }
}

/**
 * Checks if file exists
 */
export async function fileExists(path: string): Promise<boolean> {
  try {
    const stat = await Deno.stat(path);
    return stat.isFile;
  } catch {
    return false;
  }
}
