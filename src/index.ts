import { Command } from 'commander';
import { createRequire } from 'node:module';
import { renderBanner, renderInfo } from './lib/banner.js';
import { checkForUpdates } from './lib/update.js';
import { ensureInitialized } from './lib/onboarding.js';

const require = createRequire(import.meta.url);
const pkg = require('../package.json');

const isQuiet = process.argv.includes('--quiet') || process.argv.includes('-q');

if (!isQuiet) {
  renderBanner();
  renderInfo(pkg);
}

checkForUpdates(pkg).catch(() => {});

const isSetupCommand = process.argv.some(
  (arg) => arg === 'setup' || arg === 'init' || arg === '--help' || arg === '-h' || arg === '--version' || arg === '-V'
);
if (!isSetupCommand) {
  await ensureInitialized();
}

import { setupCommand } from './commands/setup.js';
import { listCommand } from './commands/list.js';
import { addCommand } from './commands/add.js';
import { editCommand } from './commands/edit.js';
import { removeCommand } from './commands/remove.js';
import { setCommand } from './commands/set.js';
import { unsetCommand } from './commands/unset.js';

const program = new Command();

program
  .name('agentprofile')
  .description('Manage configuration profiles for LLM agent tools')
  .version(pkg.version)
  .option('-q, --quiet', 'Suppress banner output');

program.command('setup').description('Initialize the agentprofile system').action(setupCommand);

program
  .command('init')
  .description('Initialize the agentprofile system (alias for setup)')
  .action(setupCommand);

program
  .command('list')
  .description('List available profiles')
  .argument('[agent]', 'Filter by agent name')
  .action(listCommand);

program
  .command('add')
  .description('Create a new profile')
  .argument('<agent>', 'Agent name (claude/opencode)')
  .argument('[name]', 'Profile name')
  .action(addCommand);

program
  .command('edit')
  .description('Edit a profile configuration')
  .argument('<agent>', 'Agent name')
  .argument('<name>', 'Profile name')
  .action(editCommand);

program
  .command('remove')
  .alias('rm')
  .description('Remove a profile')
  .argument('<agent>', 'Agent name (claude/opencode)')
  .argument('[name]', 'Profile name')
  .action(removeCommand);

program
  .command('set')
  .description('Set the active profile for the current directory')
  .argument('<agent>', 'Agent name')
  .argument('[name]', 'Profile name')
  .option('-y, --allow', 'Run direnv allow after updating files')
  .action(setCommand);

program
  .command('unset')
  .description('Unset the active profile for the current directory')
  .argument('<agent>', 'Agent name')
  .option('-y, --allow', 'Run direnv allow after updating files')
  .action(unsetCommand);

program.parse();
