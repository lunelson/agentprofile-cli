import { runOnboarding } from '../lib/onboarding.js';

export async function setupCommand(): Promise<void> {
  await runOnboarding({ isRerun: true });
}
