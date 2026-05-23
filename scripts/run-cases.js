"use strict"

const fs = require("fs")
const path = require("path")
const { performance } = require("perf_hooks")

function usage() {
  console.error("Usage: node scripts/run-cases.js <problem-dir>")
  process.exit(1)
}

function readJson(filePath) {
  return JSON.parse(fs.readFileSync(filePath, "utf8"))
}

function pad(value, size = 2) {
  return String(value).padStart(size, "0")
}

function buildReportFileName(date = new Date()) {
  return [
    date.getFullYear(),
    pad(date.getMonth() + 1),
    pad(date.getDate())
  ].join("") +
    "-" +
    [
      pad(date.getHours()),
      pad(date.getMinutes()),
      pad(date.getSeconds())
    ].join("") +
    ".json"
}

function exactEqual(left, right) {
  return JSON.stringify(left) === JSON.stringify(right)
}

function normalizeMemory(bytes) {
  return Number((bytes / 1024 / 1024).toFixed(3))
}

function formatError(error) {
  return {
    name: error && error.name ? error.name : "Error",
    message: error && error.message ? error.message : String(error),
    stack: error && error.stack ? error.stack : ""
  }
}

async function runCase(solve, testCase) {
  const beforeBytes = process.memoryUsage().heapUsed
  const startedAt = performance.now()

  try {
    const actual = await Promise.resolve(solve(...testCase.input))
    const timeMs = Number((performance.now() - startedAt).toFixed(3))
    const afterBytes = process.memoryUsage().heapUsed
    const passed = exactEqual(actual, testCase.expected)

    return {
      status: passed ? "accepted" : "wrong_answer",
      actual,
      expected: testCase.expected,
      timeMs,
      memory: normalizeMemory(Math.max(beforeBytes, afterBytes)),
      memoryDelta: normalizeMemory(afterBytes - beforeBytes)
    }
  } catch (error) {
    return {
      status: "runtime_error",
      timeMs: Number((performance.now() - startedAt).toFixed(3)),
      error: formatError(error)
    }
  }
}

function buildSummary(problem, cases, results, totalTimeMs) {
  const passed = results.filter((item) => item.status === "accepted").length
  const maxMemoryMb = Math.max(0, ...results.map((item) => item.memory || 0))
  const maxTimeMs = Math.max(0, ...results.map((item) => item.timeMs || 0))
  const withinTimeLimit = maxTimeMs <= problem.limits.timeMs
  const withinMemoryLimit = maxMemoryMb <= problem.limits.memoryMb

  return {
    status: passed === cases.length ? "accepted" : "failed",
    passed,
    total: cases.length,
    passRate: Number(((passed / cases.length) * 100).toFixed(2)),
    totalTimeMs: Number(totalTimeMs.toFixed(3)),
    maxCaseTimeMs: Number(maxTimeMs.toFixed(3)),
    peakMemoryMb: maxMemoryMb,
    limits: {
      timeMs: problem.limits.timeMs,
      memoryMb: problem.limits.memoryMb
    },
    withinLimits: {
      time: withinTimeLimit,
      memory: withinMemoryLimit
    }
  }
}

async function main() {
  const problemDirArg = process.argv[2]
  if (!problemDirArg) usage()

  const problemDir = path.resolve(problemDirArg)
  const problem = readJson(path.join(problemDir, "problem.json"))
  const cases = readJson(path.join(problemDir, "cases.json"))
  const solve = require(path.join(problemDir, "solve.js"))

  if (!Array.isArray(cases) || cases.length === 0) {
    throw new Error("cases.json must be a non-empty array")
  }

  if (!problem.judge || problem.judge.type !== "exact") {
    throw new Error("Only judge.type=exact is supported in the current runner")
  }

  if (typeof solve !== "function") {
    throw new Error("solve.js must export a function")
  }

  const startAll = performance.now()
  const results = []
  for (const [index, testCase] of cases.entries()) {
    const outcome = await runCase(solve, testCase)
    results.push({
      index: index + 1,
      input: testCase.input,
      source: testCase.source || "custom",
      ...outcome
    })
  }
  const totalTimeMs = performance.now() - startAll

  const report = {
    problem: {
      slug: problem.slug,
      title: problem.title
    },
    summary: buildSummary(problem, cases, results, totalTimeMs),
    cases: results
  }

  const reportsDir = path.join(problemDir, "reports")
  fs.mkdirSync(reportsDir, { recursive: true })
  const reportPath = path.join(reportsDir, buildReportFileName())
  fs.writeFileSync(reportPath, `${JSON.stringify(report, null, 2)}\n`)

  console.log(`Problem: ${problem.title} (${problem.slug})`)
  console.log(
    `Result: ${report.summary.passed}/${report.summary.total} passed (${report.summary.passRate}%)`
  )
  console.log(
    `Time: total ${report.summary.totalTimeMs} ms, max case ${report.summary.maxCaseTimeMs} ms, limit ${problem.limits.timeMs} ms`
  )
  console.log(
    `Memory: peak ${report.summary.peakMemoryMb} MB, limit ${problem.limits.memoryMb} MB`
  )
  console.log(
    `Limits: time=${report.summary.withinLimits.time ? "ok" : "exceeded"}, memory=${report.summary.withinLimits.memory ? "ok" : "exceeded"}`
  )

  for (const item of report.cases) {
    console.log(
      `Case ${item.index}: ${item.status} | source=${item.source} | time=${item.timeMs} ms` +
        (typeof item.memory === "number" ? ` | mem=${item.memory} MB` : "")
    )
  }

  console.log(`Report: ${reportPath}`)
}

main().catch((error) => {
  console.error(error && error.stack ? error.stack : String(error))
  process.exit(1)
})
