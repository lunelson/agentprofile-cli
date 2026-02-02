import { defineCommand } from 'citty';
import { outro, select, confirm, isCancel, cancel } from '@clack/prompts';
import { ConfigManager } from '../lib/config.js';
import { SUPPORTED_TOOLS } from '../types/index.js';
import color from 'picocolors';
import fs from 'node:fs/promises';
import path from 'node:path';

export async function removeCommand(agent: string, name?: string) {
  if (!SUPPORTED_TOOLS[agent]) {
    console.error(color.red(`Unsupported agent: ${agent}`));
    process.exit(1);
  }

  const config = new ConfigManager();
  await config.init();
  const profiles = await config.getProfiles(agent);

  if (profiles.length === 0) {
    console.error(color.red(`No profiles found for ${agent}`));
    process.exit(1);
  }

  let resolvedName = name;

  if (!resolvedName) {
    const response = await select({
      message: 'Select a profile to remove:',
      options: profiles.map((p) => ({
        value: p.slug,
        label: p.name,
        hint: p.description,
      })),
    });

    if (isCancel(response)) {
      cancel('Operation cancelled.');
      process.exit(0);
    }
    resolvedName = response as string;
  }

  const profileDir = path.join(config.getContentDir(), agent, resolvedName);
  try {
    await fs.access(profileDir);
  } catch {
    console.error(color.red(`Profile '${resolvedName}' not found for agent '${agent}'`));
    process.exit(1);
  }

  const shouldDelete = await confirm({
    message: `Are you sure you want to delete the profile ${color.cyan(resolvedName)}? This cannot be undone.`,
    initialValue: false,
  });

  if (isCancel(shouldDelete) || !shouldDelete) {
    cancel('Operation cancelled.');
    process.exit(0);
  }

  await fs.rm(profileDir, { recursive: true, force: true });

  outro(`Deleted profile ${color.cyan(resolvedName)} for ${agent}.`);
}

export default defineCommand({
  meta: {
    name: 'remove',
    description: 'Remove a profile (alias: rm)',
  },
  args: {
    agent: {
      type: 'positional',
      description: 'Agent name (claude/opencode)',
      required: true,
    },
    name: {
      type: 'positional',
      description: 'Profile name',
      required: false,
    },
  },
  async run({ args }) {
    await removeCommand(args.agent, args.name);
  },
});
