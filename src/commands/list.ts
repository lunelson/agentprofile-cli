import { ConfigManager } from '../lib/config.js';
import { SUPPORTED_TOOLS } from '../types/index.js';
import color from 'picocolors';

export async function listCommand(agent?: string) {
  const config = new ConfigManager();
  
  if (agent && !SUPPORTED_TOOLS[agent]) {
    console.error(color.red(`Unsupported agent: ${agent}`));
    process.exit(1);
  }

  const agents = agent ? [agent] : Object.keys(SUPPORTED_TOOLS);
  
  for (const a of agents) {
    const profiles = await config.getProfiles(a);
    console.log(color.bold(`\n${SUPPORTED_TOOLS[a].description} Profiles:`));
    if (profiles.length === 0) {
      console.log(color.dim('  No profiles found'));
    } else {
      for (const p of profiles) {
        console.log(`  ${color.cyan(p.name)} - ${p.description || 'No description'}`);
      }
    }
  }
}
