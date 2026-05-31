---
name: leetcode-local-judge
description: Fetch a LeetCode problem from a problem URL or slug into the local repository, generating `problem.json`, `prompt.md`, and `solve.js` for the local judge workflow. Use when the user asks to generate a LeetCode problem locally, provides a LeetCode problem URL, or wants to prepare a problem directory before generating cases or running tests.
---

# LeetCode Local Judge

Use this skill when the user wants to bring a LeetCode problem into the local repository.

## Inputs

Prefer one of these forms:

- A full LeetCode problem URL, such as `https://leetcode.cn/problems/elimination-game/description/`
- A slug, such as `elimination-game`

Optional context:

- Source site: `leetcode-cn` or `leetcode-com`
- Output directory
- Language, default `javascript`
- Whether existing files may be overwritten

## Workflow

1. Parse the URL or slug into:
   - `source`
   - `slug`
2. Run `scripts/fetch-problem.sh`.
3. Confirm the generated files:
   - `problem.json`
   - `prompt.md`
   - `solve.js`

## Command

```bash
bash skills/leetcode-local-judge/scripts/fetch-problem.sh '<problem-url-or-slug>' [output-dir] [lang]
```

Examples:

```bash
bash skills/leetcode-local-judge/scripts/fetch-problem.sh 'https://leetcode.cn/problems/elimination-game/description/'
bash skills/leetcode-local-judge/scripts/fetch-problem.sh 'elimination-game' 'elimination-game' 'javascript'
```

## Notes

- The script uses LeetCode GraphQL first.
- It currently supports `leetcode.cn` and `leetcode.com`.
- JavaScript templates are normalized to export the function for the local runner.
- Do not invent extra metadata fields that the local judge does not consume.
