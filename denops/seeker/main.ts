// Seeker - Neovim Fuzzy Finder Plugin
// Main entry point for denops plugin

import type { Entrypoint } from "@denops/std";

export const main: Entrypoint = (denops) => {
  denops.dispatcher = {
    async findFiles(_options: unknown): Promise<void> {
      // To be implemented
      await denops.cmd('echo "Seeker: findFiles not yet implemented"');
    },
    async gitFiles(_options: unknown): Promise<void> {
      // To be implemented
      await denops.cmd('echo "Seeker: gitFiles not yet implemented"');
    },
    async grepString(_options: unknown): Promise<void> {
      // To be implemented
      await denops.cmd('echo "Seeker: grepString not yet implemented"');
    },
    async liveGrep(_options: unknown): Promise<void> {
      // To be implemented
      await denops.cmd('echo "Seeker: liveGrep not yet implemented"');
    },
  };

  console.log("Seeker plugin loaded");
};
