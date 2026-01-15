const BOOTSTRAP_BEGIN = '### agent-profiles:begin';
const BOOTSTRAP_END = '### agent-profiles:end';
const HEADER = '# tool-generated; do not edit';

function escapeRegExp(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function ensureEndsWithNewline(content: string) {
  return content.endsWith('\n') ? content : `${content}\n`;
}

export function ensureBootstrapBlock(content: string) {
  const block = `${BOOTSTRAP_BEGIN}
watch_file .envrc.agent-profiles
source_env_if_exists .envrc.agent-profiles
${BOOTSTRAP_END}`;
  const blockRegex = new RegExp(
    `${escapeRegExp(BOOTSTRAP_BEGIN)}[\\s\\S]*?${escapeRegExp(BOOTSTRAP_END)}`
  );

  if (blockRegex.test(content)) {
    return ensureEndsWithNewline(content.replace(blockRegex, block));
  }

  const prefix = content.length && !content.endsWith('\n') ? `${content}\n` : content;
  return ensureEndsWithNewline(`${prefix}${block}`);
}

function normalizeHeader(content: string) {
  const trimmedStart = content.trimStart();
  let next = trimmedStart.startsWith(HEADER)
    ? trimmedStart
    : `${HEADER}\n${trimmedStart ? `\n${trimmedStart}` : ''}`;
  return ensureEndsWithNewline(next);
}

export function updateAgentBlock(
  content: string,
  agent: string,
  envVar: string,
  profilePath: string
) {
  const begin = `### agent-profiles:begin ${agent}`;
  const end = `### agent-profiles:end ${agent}`;
  const block = `${begin}
export ${envVar}="${profilePath}"
${end}`;
  const blockRegex = new RegExp(`${escapeRegExp(begin)}[\\s\\S]*?${escapeRegExp(end)}`);
  let next = content;

  if (blockRegex.test(next)) {
    next = next.replace(blockRegex, block);
  } else {
    const prefix = next.length && !next.endsWith('\n') ? `${next}\n` : next;
    next = `${prefix}${block}\n`;
  }

  return normalizeHeader(next);
}

export function removeAgentBlock(content: string, agent: string) {
  const begin = `### agent-profiles:begin ${agent}`;
  const end = `### agent-profiles:end ${agent}`;
  const blockRegex = new RegExp(`${escapeRegExp(begin)}[\\s\\S]*?${escapeRegExp(end)}\\n?`, 'g');
  let next = content.replace(blockRegex, '');
  next = next.replace(/\n{3,}/g, '\n\n').trim();
  return normalizeHeader(next);
}
