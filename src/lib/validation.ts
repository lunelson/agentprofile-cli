const NAME_REGEX = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;

export function validateProfileName(name: string): string | null {
  const trimmed = name.trim();
  if (trimmed.length === 0) return 'Profile name is required.';
  if (trimmed !== name) return 'Profile name must not include surrounding whitespace.';
  if (!NAME_REGEX.test(name)) {
    return 'Profile name must be slug-like (letters, numbers, ".", "-", "_").';
  }
  if (name.includes('..')) return 'Profile name must not include "..".';
  return null;
}
