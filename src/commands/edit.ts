import { defineCommand } from 'citty';
import { outro } from '@clack/prompts';
import { ConfigManager } from '../lib/config.js';
import { SUPPORTED_TOOLS } from '../types/index.js';
import color from 'picocolors';
import { spawn } from 'node:child_process';
import path from 'node:path';

export async function editCommand(agent: string, name: string) {
  if (!SUPPORTED_TOOLS[agent]) {
    console.error(color.red(`Unsupported agent: ${agent}`));
    process.exit(1);
  }

  const config = new ConfigManager();
  await config.init();
  const profileDir = path.join(config.getContentDir(), agent, name);

  const editor = process.env.EDITOR;
  if (editor) {
    const child = spawn(editor, [profileDir], { stdio: 'inherit' });
    child.on('exit', () => {
      outro('Editor closed');
    });
    return;
  }

  const platform = process.platform;
  const openCommand = platform === 'darwin' ? 'open' : platform === 'linux' ? 'xdg-open' : null;

  if (!openCommand) {
    console.log(profileDir);
    return;
  }

  const child = spawn(openCommand, [profileDir], { stdio: 'inherit' });
  child.on('error', () => {
    console.log(profileDir);
  });
}

export default defineCommand({
  meta: {
    name: 'edit',
    description: 'Edit a profile configuration',
  },
  args: {
    agent: {
      type: 'positional',
      description: 'Agent name',
      required: true,
    },
    name: {
      type: 'positional',
      description: 'Profile name',
      required: true,
    },
  },
  async run({ args }) {
    await editCommand(args.agent, args.name);
  },
});
