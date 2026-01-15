import { outro } from '@clack/prompts';
import { SUPPORTED_TOOLS } from '../types/index.js';
import color from 'picocolors';
import fs from 'node:fs/promises';
import path from 'node:path';
import { removeAgentBlock } from '../lib/envrc.js';
import { spawn } from 'node:child_process';

type UnsetOptions = {
  allow?: boolean;
};

function runDirenvAllow() {
  return new Promise<void>((resolve, reject) => {
    const child = spawn('direnv', ['allow'], { stdio: 'inherit' });
    child.on('error', reject);
    child.on('exit', () => resolve());
  });
}

export async function unsetCommand(agent: string, options?: UnsetOptions) {
  if (!SUPPORTED_TOOLS[agent]) {
    console.error(color.red(`Unsupported agent: ${agent}`));
    process.exit(1);
  }

  const cwd = process.cwd();
  const managedEnvrcPath = path.join(cwd, '.envrc.agent-profiles');
  let managedContent = '';
  try {
    managedContent = await fs.readFile(managedEnvrcPath, 'utf-8');
  } catch {
    managedContent = '';
  }

  const nextManaged = removeAgentBlock(managedContent, agent);
  await fs.writeFile(managedEnvrcPath, nextManaged);

  if (options?.allow) {
    await runDirenvAllow();
    outro(`Unset ${agent} profile (direnv allowed).`);
  } else {
    outro(`Unset ${agent} profile.`);
    console.log(color.dim('Run \'direnv allow\' to apply changes.'));
  }
}
