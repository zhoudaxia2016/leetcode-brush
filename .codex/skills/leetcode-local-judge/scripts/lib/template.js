"use strict"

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

module.exports = {
  normalizeJavaScriptTemplate,
  pickSnippet
}
