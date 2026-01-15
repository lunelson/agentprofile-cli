import { outro, select, isCancel, cancel } from '@clack/prompts';
import { ConfigManager } from '../lib/config.js';
import { SUPPORTED_TOOLS } from '../types/index.js';
import color from 'picocolors';
import fs from 'node:fs/promises';
import path from 'node:path';
import { ensureBootstrapBlock, updateAgentBlock } from '../lib/envrc.js';
import { validateProfileName } from '../lib/validation.js';
import { spawn } from 'node:child_process';
import { getDirenvHookHint, isDirenvHookLoaded } from '../lib/direnv.js';

type SetOptions = {
  allow?: boolean;
};

function profileEnvPath(agent: string, name: string) {
  return `$HOME/.config/agent-profiles/${agent}/${name}`;
}

function runDirenvAllow() {
  return new Promise<void>((resolve, reject) => {
    const child = spawn('direnv', ['allow'], { stdio: 'inherit' });
    child.on('error', reject);
    child.on('exit', () => resolve());
  });
}

export async function setCommand(
  agent: string,
  name?: string | SetOptions,
  options?: SetOptions
) {
  let resolvedName: string | undefined = typeof name === 'string' ? name : undefined;
  const resolvedOptions = typeof name === 'object' ? name : options;
  if (!SUPPORTED_TOOLS[agent]) {
    console.error(color.red(`Unsupported agent: ${agent}`));
    process.exit(1);
  }

  const config = new ConfigManager();
  
  if (!resolvedName) {
    const profiles = await config.getProfiles(agent);
    if (profiles.length === 0) {
      console.error(color.red(`No profiles found for ${agent}`));
      console.log(color.dim(`Run 'agent-profiles add ${agent}' to create one.`));
      process.exit(1);
    }

    const response = await select({
      message: 'Select a profile to activate:',
      options: profiles.map(p => ({
        value: p.name,
        label: p.name,
        hint: p.description
      }))
    });

    if (isCancel(response)) {
      cancel('Operation cancelled.');
      process.exit(0);
    }
    resolvedName = response as string;
  } else {
    const validationError = validateProfileName(resolvedName);
    if (validationError) {
      console.error(color.red(validationError));
      process.exit(1);
    }
  }
  if (!resolvedName) {
    console.error(color.red('Profile name is required.'));
    process.exit(1);
  }

  const cwd = process.cwd();
  const envrcPath = path.join(cwd, '.envrc');
  const managedEnvrcPath = path.join(cwd, '.envrc.agent-profiles');
  const profileDir = path.join(config.getConfigDir(), agent, resolvedName);
  
  try {
    await fs.access(profileDir);
  } catch {
    console.error(color.red(`Profile '${name}' not found for agent '${agent}'`));
    process.exit(1);
  }

  let envrcContent = '';
  try {
    envrcContent = await fs.readFile(envrcPath, 'utf-8');
  } catch {
    envrcContent = '';
  }

  const nextEnvrc = ensureBootstrapBlock(envrcContent);
  await fs.writeFile(envrcPath, nextEnvrc);

  let managedContent = '';
  try {
    managedContent = await fs.readFile(managedEnvrcPath, 'utf-8');
  } catch {
    managedContent = '';
  }

  const envVar = SUPPORTED_TOOLS[agent].envVar;
  const profilePath = profileEnvPath(agent, resolvedName);
  const nextManaged = updateAgentBlock(managedContent, agent, envVar, profilePath);
  await fs.writeFile(managedEnvrcPath, nextManaged);

  if (resolvedOptions?.allow) {
    await runDirenvAllow();
    outro(`Activated ${color.cyan(resolvedName)} profile for ${agent} (direnv allowed).`);
  } else {
    outro(`Activated ${color.cyan(resolvedName)} profile for ${agent}.`);
    console.log(color.dim('Run \'direnv allow\' to apply changes.'));
  }

  if (!isDirenvHookLoaded(process.env)) {
    const hint = getDirenvHookHint(process.env.SHELL);
    console.log(color.yellow('direnv hook not detected in this shell.'));
    console.log(color.dim(`Add this to your shell rc and restart: ${hint}`));
  }
}
