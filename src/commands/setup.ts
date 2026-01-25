import { intro, outro, spinner, note } from '@clack/prompts';
import { ConfigManager } from '../lib/config.js';
import color from 'picocolors';
import { exec } from 'node:child_process';
import { promisify } from 'node:util';

const execAsync = promisify(exec);

export async function setupCommand() {
  intro(color.bgCyan(' Agentprofile Setup '));

  const s = spinner();
  const config = new ConfigManager();
  await config.init();

  s.start('Checking dependencies');

  // Check direnv
  try {
    await execAsync('direnv --version');
    s.stop('Dependencies checked');
  } catch {
    s.stop('Missing dependencies');
    note('direnv is not installed. Please install it first:\nbrew install direnv', 'Error');
    process.exit(1);
  }

  s.start('Creating directory structure');
  await config.ensureConfigDir();
  s.stop('Directory structure created');

  outro(
    `Setup complete! Run ${color.cyan("'agentprofile add <agent>'")} to create your first profile.`
  );
}
