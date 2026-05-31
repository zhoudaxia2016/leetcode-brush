"use strict"

const fs = require("fs")
const path = require("path")

function buildProblemJson(question, source, functionName) {
  return {
    slug: question.titleSlug,
    title: source === "leetcode-cn" && question.translatedTitle
      ? question.translatedTitle
      : question.title,
    source,
    frontendId: question.questionFrontendId,
    difficulty: String(question.difficulty || "").toLowerCase(),
    functionName,
    language: "javascript",
    judge: {
      type: "exact"
    }
  }
}

function writeProblemFiles(outputDir, question, source, template, prompt) {
  fs.mkdirSync(outputDir, { recursive: true })

  fs.writeFileSync(
    path.join(outputDir, "problem.json"),
    `${JSON.stringify(buildProblemJson(question, source, template.functionName), null, 2)}\n`,
    "utf8"
  )
  fs.writeFileSync(path.join(outputDir, "prompt.md"), prompt, "utf8")
  fs.writeFileSync(path.join(outputDir, "solve.js"), template.code, "utf8")
}

module.exports = {
  writeProblemFiles
}
