import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { CliConfig, Meta, SUPPORTED_TOOLS } from '../types/index.js';
import { validateProfileName } from './validation.js';
import { getAgentGitignore } from './gitignore.js';

// Resolution order for profilesDir:
// 1. AGENTPROFILE_PROFILES_DIR environment variable
// 2. config.json profilesDir setting
// 3. Default: ./profiles (relative to configDir)

function getXdgConfigHome(): string {
  return process.env.XDG_CONFIG_HOME || path.join(os.homedir(), '.config');
}

function getDefaultConfigDir(): string {
  // AGENTPROFILE_CONFIG_DIR overrides everything
  if (process.env.AGENTPROFILE_CONFIG_DIR) {
    return process.env.AGENTPROFILE_CONFIG_DIR;
  }
  return path.join(getXdgConfigHome(), 'agentprofile');
}

export class ConfigManager {
  private configDir: string;
  private profilesDir: string;
  private tools: typeof SUPPORTED_TOOLS;
  private cliConfig: CliConfig | null = null;

  constructor() {
    this.configDir = getDefaultConfigDir();
    this.tools = SUPPORTED_TOOLS;
    // profilesDir will be resolved lazily or after loading config
    this.profilesDir = this.resolveProfilesDir();
  }

  private resolveProfilesDir(): string {
    // 1. Environment variable takes precedence
    if (process.env.AGENTPROFILE_PROFILES_DIR) {
      return process.env.AGENTPROFILE_PROFILES_DIR;
    }
    // 2. Config file setting (if loaded)
    if (this.cliConfig?.profilesDir) {
      const configuredDir = this.cliConfig.profilesDir;
      // If relative path, resolve relative to configDir
      if (!path.isAbsolute(configuredDir)) {
        return path.join(this.configDir, configuredDir);
      }
      return configuredDir;
    }
    // 3. Default: ./profiles subdirectory
    return path.join(this.configDir, 'profiles');
  }

  private async loadCliConfig(): Promise<CliConfig> {
    const configPath = path.join(this.configDir, 'config.json');
    try {
      const content = await fs.readFile(configPath, 'utf-8');
      return JSON.parse(content) as CliConfig;
    } catch {
      return {};
    }
  }

  async init(): Promise<void> {
    this.cliConfig = await this.loadCliConfig();
    this.profilesDir = this.resolveProfilesDir();
  }

  getConfigDir(): string {
    return this.configDir;
  }

  getProfilesDir(): string {
    return this.profilesDir;
  }

  async ensureConfigDir(): Promise<void> {
    // Create base config directory
    await fs.mkdir(this.configDir, { recursive: true });

    // Create config.json if not exists
    const configPath = path.join(this.configDir, 'config.json');
    try {
      await fs.access(configPath);
    } catch {
      const defaultConfig: CliConfig = {
        profilesDir: './profiles',
      };
      await fs.writeFile(configPath, JSON.stringify(defaultConfig, null, 2));
      this.cliConfig = defaultConfig;
      this.profilesDir = this.resolveProfilesDir();
    }

    // Create profiles directory
    await fs.mkdir(this.profilesDir, { recursive: true });

    // Create tool directories inside profiles
    for (const tool of Object.keys(this.tools)) {
      const toolDir = path.join(this.profilesDir, tool);
      await fs.mkdir(toolDir, { recursive: true });
      await this.ensureAgentGitignore(toolDir, tool);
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
    const agentDir = path.join(this.profilesDir, agent);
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

    const profileDir = path.join(this.profilesDir, agent, name);
    await fs.mkdir(profileDir, { recursive: true });

    const meta: Meta = {
      name,
      agent,
      description,
      created_at: new Date().toISOString(),
    };

    await fs.writeFile(path.join(profileDir, 'meta.json'), JSON.stringify(meta, null, 2));

    return profileDir;
  }
}
