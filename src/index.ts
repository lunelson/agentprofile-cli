import { defineCommand, runMain } from 'citty';
import { createRequire } from 'node:module';
import { renderBanner, renderInfo } from './lib/banner.js';
import { checkForUpdates } from './lib/update.js';

const require = createRequire(import.meta.url);
const pkg = require('../package.json');

const isQuiet = process.argv.includes('--quiet') || process.argv.includes('-q');

if (!isQuiet) {
  renderBanner();
  renderInfo(pkg);
}

checkForUpdates(pkg).catch(() => {});

const main = defineCommand({
  meta: {
    name: 'agentprofile',
    version: pkg.version,
    description: pkg.description,
  },
  subCommands: {
    setup: () => import('./commands/setup.js').then((m) => m.default),
    init: () => import('./commands/init.js').then((m) => m.default),
    list: () => import('./commands/list.js').then((m) => m.default),
    add: () => import('./commands/add.js').then((m) => m.default),
    create: () => import('./commands/create.js').then((m) => m.default),
    edit: () => import('./commands/edit.js').then((m) => m.default),
    remove: () => import('./commands/remove.js').then((m) => m.default),
    rm: () => import('./commands/rm.js').then((m) => m.default),
    set: () => import('./commands/set.js').then((m) => m.default),
    unset: () => import('./commands/unset.js').then((m) => m.default),
  },
});

const isInitCommand = process.argv.some((arg) => arg === 'init' || arg === 'setup');
const isHelpOrVersion = process.argv.some(
  (arg) => arg === '--help' || arg === '-h' || arg === '--version' || arg === '-V'
);

if (!isInitCommand && !isHelpOrVersion) {
  const { ensureInitialized } = await import('./lib/onboarding.js');
  await ensureInitialized();
}

runMain(main);
