import { defineCommand } from 'citty';
import { outro } from '@clack/prompts';
import { SUPPORTED_TOOLS } from '../types/index.js';
import color from 'picocolors';
import fs from 'node:fs/promises';
import path from 'node:path';
import {
  ensureBootstrapBlock,
  removeAgentBlock,
  MANAGED_ENVRC_FILENAME,
  LEGACY_MANAGED_ENVRC_FILENAME,
} from '../lib/envrc.js';
import { spawn } from 'node:child_process';

type UnsetOptions = {
  allow?: boolean;
};

function runDirenvAllow() {
  return new Promise<void>((resolve, reject) => {
    const child = spawn('direnv', ['allow'], { stdio: 'inherit' });
    child.on('error', reject);
    child.on('exit', (code) => {
      if (code === 0) return resolve();
      reject(new Error(`direnv allow failed with exit code ${code ?? 'unknown'}`));
    });
  });
}

async function resolveManagedEnvrcPath(cwd: string) {
  const nextPath = path.join(cwd, MANAGED_ENVRC_FILENAME);
  const legacyPath = path.join(cwd, LEGACY_MANAGED_ENVRC_FILENAME);

  try {
    await fs.access(nextPath);
    return nextPath;
  } catch {
    // Continue
  }

  try {
    await fs.access(legacyPath);
    try {
      await fs.rename(legacyPath, nextPath);
    } catch {
      try {
        const legacyContent = await fs.readFile(legacyPath, 'utf-8');
        await fs.writeFile(nextPath, legacyContent);
        await fs.unlink(legacyPath);
      } catch {
        // If migration fails, we'll fall back to an empty file.
      }
    }
  } catch {
    // No legacy file
  }

  return nextPath;
}

export async function unsetCommand(agent: string, options?: UnsetOptions) {
  if (!SUPPORTED_TOOLS[agent]) {
    console.error(color.red(`Unsupported agent: ${agent}`));
    process.exit(1);
  }

  const cwd = process.cwd();
  const envrcPath = path.join(cwd, '.envrc');
  try {
    const envrcContent = await fs.readFile(envrcPath, 'utf-8');
    const nextEnvrc = ensureBootstrapBlock(envrcContent);
    await fs.writeFile(envrcPath, nextEnvrc);
  } catch {
    // No .envrc to update
  }

  const managedEnvrcPath = await resolveManagedEnvrcPath(cwd);
  let managedContent = '';
  try {
    managedContent = await fs.readFile(managedEnvrcPath, 'utf-8');
  } catch {
    managedContent = '';
  }

  const nextManaged = removeAgentBlock(managedContent, agent);
  await fs.writeFile(managedEnvrcPath, nextManaged);

  if (options?.allow) {
    try {
      await runDirenvAllow();
      outro(`Unset ${agent} profile (direnv allowed).`);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      console.error(color.red(message));
      process.exit(1);
    }
  } else {
    outro(`Unset ${agent} profile.`);
    console.log(color.dim("Run 'direnv allow' to apply changes."));
  }
}

export default defineCommand({
  meta: {
    name: 'unset',
    description: 'Unset the active profile for the current directory',
  },
  args: {
    agent: {
      type: 'positional',
      description: 'Agent name',
      required: true,
    },
    allow: {
      type: 'boolean',
      alias: 'y',
      description: 'Run direnv allow after updating files',
    },
  },
  async run({ args }) {
    await unsetCommand(args.agent, { allow: args.allow });
  },
});
