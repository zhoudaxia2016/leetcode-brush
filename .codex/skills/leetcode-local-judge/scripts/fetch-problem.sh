#!/usr/bin/env bash
set -euo pipefail

INPUT="${1:-}"
OUTPUT_DIR="${2:-}"
LANG="${3:-javascript}"

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
JS_SCRIPT="$SCRIPT_DIR/fetch-problem.js"

if [[ -z "$INPUT" ]]; then
  echo "Usage: bash .codex/skills/leetcode-local-judge/scripts/fetch-problem.sh <problem-url-or-slug> [output-dir] [lang]" >&2
  exit 1
fi

SOURCE="leetcode-cn"
SLUG="$INPUT"

if [[ "$INPUT" =~ ^https?:// ]]; then
  if [[ "$INPUT" == *"leetcode.cn"* ]]; then
    SOURCE="leetcode-cn"
  elif [[ "$INPUT" == *"leetcode.com"* ]]; then
    SOURCE="leetcode-com"
  else
    echo "Unsupported URL: $INPUT" >&2
    exit 1
  fi

  SLUG="$(printf '%s' "$INPUT" | sed -E 's#https?://[^/]+/problems/([^/]+)/?.*#\1#')"
fi

if [[ "$SOURCE" == "leetcode-cn" ]]; then
  ENDPOINT="https://leetcode.cn/graphql/"
else
  ENDPOINT="https://leetcode.com/graphql/"
fi

QUERY='query questionData($titleSlug: String!) { question(titleSlug: $titleSlug) { questionFrontendId title titleSlug translatedTitle content translatedContent difficulty codeSnippets { langSlug code } sampleTestCase exampleTestcases topicTags { name slug } } }'

BODY="$(node -e 'const [slug, query] = process.argv.slice(1); process.stdout.write(JSON.stringify({ operationName: "questionData", variables: { titleSlug: slug }, query }));' "$SLUG" "$QUERY")"

RESPONSE="$(
  curl -L "$ENDPOINT" \
    -H 'content-type: application/json' \
    --data-raw "$BODY"
)"

printf '%s' "$RESPONSE" | node "$JS_SCRIPT" "$INPUT" "$OUTPUT_DIR" "$LANG"
