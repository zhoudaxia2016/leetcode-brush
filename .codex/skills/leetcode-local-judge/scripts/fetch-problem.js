"use strict"

const path = require("path")
const { fetchProblem, parseInput } = require("./lib/leetcode")
const { writeProblemFiles } = require("./lib/files")
const { buildPrompt } = require("./lib/render")
const { normalizeJavaScriptTemplate, pickSnippet } = require("./lib/template")

function usage() {
  console.error(
    "Usage: node .codex/skills/leetcode-local-judge/scripts/fetch-problem.js <problem-url-or-slug> [output-dir] [lang]"
  )
  process.exit(1)
}

async function main() {
  const rawInput = process.argv[2]
  const outputDirArg = process.argv[3]
  const lang = process.argv[4] || "javascript"

  if (!rawInput) usage()

  if (lang !== "javascript") {
    throw new Error("Only javascript is supported in the current local judge flow")
  }

  const parsed = parseInput(rawInput)
  const question = await fetchProblem(parsed.source, parsed.slug)
  const outputDir = path.resolve(outputDirArg || question.titleSlug)
  const template = normalizeJavaScriptTemplate(pickSnippet(question, lang))
  const prompt = buildPrompt(question, parsed.source)

  writeProblemFiles(outputDir, question, parsed.source, template, prompt)

  console.log(`Generated: ${outputDir}`)
  console.log("- problem.json")
  console.log("- prompt.md")
  console.log("- solve.js")
}

main().catch((error) => {
  console.error(error && error.stack ? error.stack : String(error))
  process.exit(1)
})
