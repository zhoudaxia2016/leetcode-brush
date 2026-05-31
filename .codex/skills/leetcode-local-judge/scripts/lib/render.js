"use strict"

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

function buildPrompt(question, source) {
  const title = source === "leetcode-cn" && question.translatedTitle
    ? question.translatedTitle
    : question.title
  const content = source === "leetcode-cn" && question.translatedContent
    ? question.translatedContent
    : question.content

  const parts = [`# ${question.questionFrontendId}. ${title}`, "", toMarkdown(content || "")]

  if (question.sampleTestCase) {
    parts.push("", "## Sample Test Case", "", "```text", question.sampleTestCase, "```")
  }

  return `${parts.join("\n").trim()}\n`
}

module.exports = {
  buildPrompt
}
