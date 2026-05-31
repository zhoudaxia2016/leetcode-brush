"use strict"

const fs = require("fs")
const path = require("path")

function usage() {
  console.error(
    "Usage: node skills/leetcode-local-judge/scripts/fetch-problem.js <problem-url-or-slug> [output-dir] [lang]"
  )
  process.exit(1)
}

function parseInput(raw) {
  if (!raw) usage()

  if (/^https?:\/\//.test(raw)) {
    const url = new URL(raw)
    const source = url.hostname.includes("leetcode.cn") ? "leetcode-cn" : "leetcode-com"
    const match = url.pathname.match(/^\/problems\/([^/]+)/)
    if (!match) {
      throw new Error(`Unsupported LeetCode problem URL: ${raw}`)
    }
    return {
      source,
      slug: match[1]
    }
  }

  return {
    source: "leetcode-cn",
    slug: raw
  }
}

function readStdin() {
  return new Promise((resolve, reject) => {
    let data = ""
    process.stdin.setEncoding("utf8")
    process.stdin.on("data", (chunk) => {
      data += chunk
    })
    process.stdin.on("end", () => resolve(data))
    process.stdin.on("error", reject)
  })
}

function parsePayload(raw) {
  const payload = JSON.parse(raw)
  if (payload.errors && payload.errors.length > 0) {
    throw new Error(payload.errors.map((item) => item.message).join("; "))
  }

  if (!payload.data || !payload.data.question) {
    throw new Error(`Problem not found for slug: ${slug}`)
  }

  return payload.data.question
}

function decodeHtml(html) {
  return html
    .replace(/&nbsp;/g, " ")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&")
    .replace(/&#39;/g, "'")
    .replace(/&quot;/g, '"')
}

function toMarkdown(html) {
  return decodeHtml(html)
    .replace(/<pre>\s*/g, "\n```text\n")
    .replace(/\s*<\/pre>/g, "\n```\n")
    .replace(/<code>(.*?)<\/code>/gs, (_, text) => `\`${text}\``)
    .replace(/<li>/g, "- ")
    .replace(/<\/li>/g, "\n")
    .replace(/<strong>(.*?)<\/strong>/gs, (_, text) => `**${text}**`)
    .replace(/<em>(.*?)<\/em>/gs, (_, text) => `*${text}*`)
    .replace(/<sup>(.*?)<\/sup>/gs, (_, text) => `^(${text})`)
    .replace(/<\/?(p|ul|ol|div)>/g, "\n")
    .replace(/<br\s*\/?>/g, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim()
}

function pickSnippet(question, lang) {
  const snippet = (question.codeSnippets || []).find((item) => item.langSlug === lang)
  if (!snippet) {
    throw new Error(`Language template not found for ${lang}`)
  }
  return snippet.code
}

function inferFunctionName(code) {
  const patterns = [
    /var\s+([A-Za-z_$][A-Za-z0-9_$]*)\s*=\s*function/,
    /function\s+([A-Za-z_$][A-Za-z0-9_$]*)\s*\(/,
    /const\s+([A-Za-z_$][A-Za-z0-9_$]*)\s*=\s*\(/,
    /let\s+([A-Za-z_$][A-Za-z0-9_$]*)\s*=\s*\(/
  ]

  for (const pattern of patterns) {
    const match = code.match(pattern)
    if (match) return match[1]
  }

  throw new Error("Unable to infer exported function name from JavaScript template")
}

function normalizeJavaScriptTemplate(code) {
  const normalized = code.trimEnd()
  const functionName = inferFunctionName(normalized)
  const exported =
    /module\.exports\s*=/.test(normalized) ? normalized : `${normalized}\n\nmodule.exports = ${functionName}\n`

  return {
    code: exported,
    functionName
  }
}

function buildPrompt(question, source) {
  const title = source === "leetcode-cn" && question.translatedTitle
    ? question.translatedTitle
    : question.title
  const content = source === "leetcode-cn" && question.translatedContent
    ? question.translatedContent
    : question.content

  const parts = [`# ${question.questionFrontendId}. ${title}`, "", toMarkdown(content)]

  if (question.sampleTestCase) {
    parts.push("", "## Sample Test Case", "", "```text", question.sampleTestCase, "```")
  }

  return `${parts.join("\n").trim()}\n`
}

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

function writeFile(targetPath, content) {
  fs.writeFileSync(targetPath, content, "utf8")
}

async function main() {
  const rawInput = process.argv[2]
  const outputDirArg = process.argv[3]
  const lang = process.argv[4] || "javascript"

  if (lang !== "javascript") {
    throw new Error("Only javascript is supported in the current local judge flow")
  }

  const parsed = parseInput(rawInput)
  const question = parsePayload(await readStdin())
  const outputDir = path.resolve(outputDirArg || question.titleSlug)
  const template = normalizeJavaScriptTemplate(pickSnippet(question, lang))

  fs.mkdirSync(outputDir, { recursive: true })

  writeFile(
    path.join(outputDir, "problem.json"),
    `${JSON.stringify(buildProblemJson(question, parsed.source, template.functionName), null, 2)}\n`
  )
  writeFile(path.join(outputDir, "prompt.md"), buildPrompt(question, parsed.source))
  writeFile(path.join(outputDir, "solve.js"), template.code)

  console.log(`Generated: ${outputDir}`)
  console.log(`- problem.json`)
  console.log(`- prompt.md`)
  console.log(`- solve.js`)
}

main().catch((error) => {
  console.error(error && error.stack ? error.stack : String(error))
  process.exit(1)
})
