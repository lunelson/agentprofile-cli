import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { Meta, SUPPORTED_TOOLS } from '../types/index.js';
import { validateProfileName } from './validation.js';
import { getAgentGitignore } from './gitignore.js';

export class ConfigManager {
  private configDir: string;
  private tools: typeof SUPPORTED_TOOLS;

  constructor() {
    this.configDir = path.join(os.homedir(), '.config', 'agent-profiles');
    this.tools = SUPPORTED_TOOLS;
  }

  getConfigDir() {
    return this.configDir;
  }

  async ensureConfigDir() {
    await fs.mkdir(this.configDir, { recursive: true });
    
    // Create tool directories
    for (const tool of Object.keys(this.tools)) {
      const toolDir = path.join(this.configDir, tool);
      await fs.mkdir(toolDir, { recursive: true });
      await this.ensureAgentGitignore(toolDir, tool);
    }
    
    // Create config.json if not exists
    const configPath = path.join(this.configDir, 'config.json');
    try {
      await fs.access(configPath);
    } catch {
      await fs.writeFile(configPath, JSON.stringify({ tools: this.tools }, null, 2));
    }
  }

  private async ensureAgentGitignore(agentDir: string, agent: string) {
    const gitignorePath = path.join(agentDir, '.gitignore');
    try {
      await fs.access(gitignorePath);
      return;
    } catch {
      // continue
    }
    const content = getAgentGitignore(agent);
    if (!content) return;
    await fs.writeFile(gitignorePath, content);
  }

  async getProfiles(agent: string): Promise<Meta[]> {
    const agentDir = path.join(this.configDir, agent);
    try {
      const entries = await fs.readdir(agentDir, { withFileTypes: true });
      const profiles: Meta[] = [];
      
      for (const entry of entries) {
        if (entry.isDirectory()) {
          const metaPath = path.join(agentDir, entry.name, 'meta.json');
          try {
            const content = await fs.readFile(metaPath, 'utf-8');
            profiles.push(JSON.parse(content));
          } catch {
            // Skip invalid profiles
          }
        }
      }
      return profiles;
    } catch {
      return [];
    }
  }

  async createProfile(agent: string, name: string, description?: string): Promise<string> {
    if (!this.tools[agent]) {
      throw new Error(`Unsupported agent: ${agent}`);
    }
    const validationError = validateProfileName(name);
    if (validationError) {
      throw new Error(validationError);
    }

    const profileDir = path.join(this.configDir, agent, name);
    await fs.mkdir(profileDir, { recursive: true });

    const meta: Meta = {
      name,
      agent,
      description,
      created_at: new Date().toISOString()
    };

    await fs.writeFile(
      path.join(profileDir, 'meta.json'),
      JSON.stringify(meta, null, 2)
    );

    return profileDir;
  }
}
