#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
CLI_CMD=${CLI_CMD:-"node ${ROOT_DIR}/dist/index.js"}

if [[ ! -f "${ROOT_DIR}/dist/index.js" ]]; then
  echo "dist/ not found; run 'npm run build' first." >&2
  exit 1
fi

tmp_dir="$(mktemp -d /tmp/agent-profiles-smoke.XXXXXX)"
trap 'rm -rf "${tmp_dir}"' EXIT

run_cli() {
  (cd "${tmp_dir}" && ${CLI_CMD} "$@")
}

has_rg() {
  command -v rg >/dev/null 2>&1
}

debug_dump() {
  local file="$1"
  if [[ "${DEBUG:-}" == "1" && -f "${file}" ]]; then
    echo "--- ${file} ---" >&2
    cat "${file}" >&2
    echo "---" >&2
  fi
}

fail() {
  local file="$1"
  local message="$2"
  debug_dump "${file}"
  echo "${message}" >&2
  exit 1
}

assert_contains() {
  local file="$1"
  local pattern="$2"
  if has_rg; then
    rg --quiet --fixed-strings "${pattern}" "${file}" || \
      fail "${file}" "Expected pattern not found in ${file}: ${pattern}"
    return
  fi
  grep -qF "${pattern}" "${file}" || \
    fail "${file}" "Expected pattern not found in ${file}: ${pattern}"
}

assert_not_contains() {
  local file="$1"
  local pattern="$2"
  if has_rg; then
    rg --quiet --fixed-strings "${pattern}" "${file}" && \
      fail "${file}" "Unexpected pattern found in ${file}: ${pattern}"
    return
  fi
  grep -qF "${pattern}" "${file}" && \
    fail "${file}" "Unexpected pattern found in ${file}: ${pattern}"
}

run_cli set claude default

assert_contains "${tmp_dir}/.envrc" "agent-profiles:begin"
assert_contains "${tmp_dir}/.envrc" "watch_file .envrc.agent-profiles"
assert_contains "${tmp_dir}/.envrc.agent-profiles" "agent-profiles:begin claude"
assert_contains "${tmp_dir}/.envrc.agent-profiles" 'CLAUDE_CONFIG_DIR="$HOME/.config/agent-profiles/claude/default"'

run_cli set opencode default

assert_contains "${tmp_dir}/.envrc.agent-profiles" "agent-profiles:begin claude"
assert_contains "${tmp_dir}/.envrc.agent-profiles" "agent-profiles:begin opencode"

run_cli unset claude

assert_not_contains "${tmp_dir}/.envrc.agent-profiles" "agent-profiles:begin claude"
assert_contains "${tmp_dir}/.envrc.agent-profiles" "agent-profiles:begin opencode"

echo "Smoke test passed: ${tmp_dir}"
