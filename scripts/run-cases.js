"use strict"

const fs = require("fs")
const path = require("path")
const { performance } = require("perf_hooks")

function usage() {
  console.error("Usage: node scripts/run-cases.js <problem-dir> [--outputs]")
  process.exit(1)
}

function readJson(filePath) {
  return JSON.parse(fs.readFileSync(filePath, "utf8"))
}

function normalizeCaseInput(item) {
  if (Array.isArray(item)) {
    return {
      input: item
    }
  }

  if (item && Array.isArray(item.input)) {
    return {
      input: item.input
    }
  }

  throw new Error("Each case input must be an array or an object with an input array")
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

function cloneValue(value) {
  return JSON.parse(JSON.stringify(value))
}

function normalizeMemory(bytes) {
  return Number((bytes / 1024 / 1024).toFixed(3))
}

function formatSignedMs(value) {
  if (!Number.isFinite(value)) return "-"
  const fixed = Math.abs(value).toFixed(3)
  return `${value >= 0 ? "+" : "-"}${fixed}`
}

function formatSignedMb(value) {
  if (!Number.isFinite(value)) return "-"
  const fixed = Math.abs(value).toFixed(3)
  return `${value >= 0 ? "+" : "-"}${fixed}`
}

function formatMs(value) {
  return Number.isFinite(value) ? value.toFixed(3) : "-"
}

function formatMb(value) {
  return Number.isFinite(value) ? value.toFixed(3) : "-"
}

function left(value, size) {
  return String(value).padEnd(size, " ")
}

function right(value, size) {
  return String(value).padStart(size, " ")
}

function colorDelta(value, text) {
  if (!Number.isFinite(value)) return text
  if (value < 0) return `\x1b[32m${text}\x1b[0m`
  if (value > 0) return `\x1b[31m${text}\x1b[0m`
  return text
}

function stringifyValue(value) {
  if (value === undefined) return "undefined"
  return JSON.stringify(value)
}

function compactValue(value, maxLength = 48) {
  const text = stringifyValue(value)
  if (text.length <= maxLength) return text
  return `${text.slice(0, maxLength - 3)}...`
}

function formatError(error) {
  return {
    name: error && error.name ? error.name : "Error",
    message: error && error.message ? error.message : String(error),
    stack: error && error.stack ? error.stack : ""
  }
}

async function runFunction(fn, input, judgeType) {
  const args = cloneValue(input)
  const beforeBytes = process.memoryUsage().heapUsed
  const startedAt = performance.now()

  try {
    const returned = await Promise.resolve(fn(...args))
    const value = judgeType === "mutates-first-arg" ? args[0] : returned
    const timeMs = Number((performance.now() - startedAt).toFixed(3))
    const afterBytes = process.memoryUsage().heapUsed

    return {
      status: "ok",
      value,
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

async function runCase(solve, answer, testCase, judgeType) {
  const answerResult = await runFunction(answer, testCase.input, judgeType)
  const solveResult = await runFunction(solve, testCase.input, judgeType)
  const matched =
    answerResult.status === "ok" &&
    solveResult.status === "ok" &&
    exactEqual(solveResult.value, answerResult.value)
  const comparable = answerResult.status === "ok" && solveResult.status === "ok"

  return {
    status: matched ? "matched" : "different",
    matched,
    deltaTimeMs: comparable
      ? Number((solveResult.timeMs - answerResult.timeMs).toFixed(3))
      : null,
    deltaMemoryMb: comparable
      ? Number((solveResult.memory - answerResult.memory).toFixed(3))
      : null,
    solve: solveResult,
    answer: answerResult
  }
}

function buildSummary(problem, cases, results, totalTimeMs) {
  const matched = results.filter((item) => item.status === "matched").length
  const comparable = results.filter(
    (item) => Number.isFinite(item.deltaTimeMs) && Number.isFinite(item.deltaMemoryMb)
  )
  const solveTimeWins = comparable.filter((item) => item.deltaTimeMs < 0).length
  const solveMemoryWins = comparable.filter((item) => item.deltaMemoryMb < 0).length
  const maxMemoryMb = Math.max(
    0,
    ...results.flatMap((item) => [
      item.solve && typeof item.solve.memory === "number" ? item.solve.memory : 0,
      item.answer && typeof item.answer.memory === "number" ? item.answer.memory : 0
    ])
  )
  const maxTimeMs = Math.max(
    0,
    ...results.flatMap((item) => [
      item.solve ? item.solve.timeMs || 0 : 0,
      item.answer ? item.answer.timeMs || 0 : 0
    ])
  )

  return {
    status: matched === cases.length ? "matched" : "different",
    matched,
    total: cases.length,
    matchRate: Number(((matched / cases.length) * 100).toFixed(2)),
    solveTimeWins,
    solveTimeWinRate: comparable.length
      ? Number(((solveTimeWins / comparable.length) * 100).toFixed(2))
      : 0,
    solveMemoryWins,
    solveMemoryWinRate: comparable.length
      ? Number(((solveMemoryWins / comparable.length) * 100).toFixed(2))
      : 0,
    comparable: comparable.length,
    totalTimeMs: Number(totalTimeMs.toFixed(3)),
    maxCaseTimeMs: Number(maxTimeMs.toFixed(3)),
    peakMemoryMb: maxMemoryMb
  }
}

async function main() {
  const problemDirArg = process.argv[2]
  const options = new Set(process.argv.slice(3))
  if (!problemDirArg) usage()

  const problemDir = path.resolve(problemDirArg)
  const problem = readJson(path.join(problemDir, "problem.json"))
  const caseInputs = readJson(path.join(problemDir, "cases.json")).map(normalizeCaseInput)
  const solve = require(path.join(problemDir, "solve.js"))
  const answer = require(path.join(problemDir, "answer.js"))

  if (!Array.isArray(caseInputs) || caseInputs.length === 0) {
    throw new Error("cases.json must be a non-empty array")
  }

  if (!problem.judge || !["exact", "mutates-first-arg"].includes(problem.judge.type)) {
    throw new Error("Only judge.type=exact and judge.type=mutates-first-arg are supported")
  }

  if (typeof solve !== "function") {
    throw new Error("solve.js must export a function")
  }

  if (typeof answer !== "function") {
    throw new Error("answer.js must export a function")
  }

  const startAll = performance.now()
  const results = []
  for (const [index, testCase] of caseInputs.entries()) {
    const outcome = await runCase(solve, answer, testCase, problem.judge.type)
    results.push({
      index: index + 1,
      input: testCase.input,
      ...outcome
    })
  }
  const totalTimeMs = performance.now() - startAll

  const report = {
    problem: {
      slug: problem.slug,
      title: problem.title
    },
    summary: buildSummary(problem, caseInputs, results, totalTimeMs),
    cases: results
  }

  const reportsDir = path.join(problemDir, "reports")
  fs.mkdirSync(reportsDir, { recursive: true })
  const reportPath = path.join(reportsDir, buildReportFileName())
  fs.writeFileSync(reportPath, `${JSON.stringify(report, null, 2)}\n`)

  console.log(`Problem: ${problem.title} (${problem.slug})`)
  console.log(
    `Result: ${report.summary.matched}/${report.summary.total} matched (${report.summary.matchRate}%)`
  )
  console.log(
    `Time: total ${report.summary.totalTimeMs} ms, max function ${report.summary.maxCaseTimeMs} ms`
  )
  console.log(
    `Memory: peak ${report.summary.peakMemoryMb} MB`
  )

  console.log("")
  console.log(
    `${right("#", 4)}  ${left("matched", 7)}  ${right("answer ms", 10)}  ${right("solve ms", 10)}  ${right("+/- ms", 10)}  ${right("answer MB", 10)}  ${right("solve MB", 10)}  ${right("+/- MB", 10)}`
  )
  console.log(
    `${"-".repeat(4)}  ${"-".repeat(7)}  ${"-".repeat(10)}  ${"-".repeat(10)}  ${"-".repeat(10)}  ${"-".repeat(10)}  ${"-".repeat(10)}  ${"-".repeat(10)}`
  )
  for (const item of report.cases) {
    const deltaTime = formatSignedMs(item.deltaTimeMs)
    const deltaMemory = formatSignedMb(item.deltaMemoryMb)
    console.log(
      `${right(item.index, 4)}  ${left(item.matched ? "✅" : "❌️", 7)}  ${right(formatMs(item.answer.timeMs), 10)}  ${right(formatMs(item.solve.timeMs), 10)}  ${colorDelta(item.deltaTimeMs, right(deltaTime, 10))}  ${right(formatMb(item.answer.memory), 10)}  ${right(formatMb(item.solve.memory), 10)}  ${colorDelta(item.deltaMemoryMb, right(deltaMemory, 10))}`
    )
  }

  if (options.has("--outputs")) {
    console.log("")
    console.log("Outputs:")
    console.log(
      `${right("#", 4)}  ${left("input", 50)}  ${left("answer", 24)}  ${left("solve", 24)}`
    )
    console.log(
      `${"-".repeat(4)}  ${"-".repeat(50)}  ${"-".repeat(24)}  ${"-".repeat(24)}`
    )
    for (const item of report.cases) {
      console.log(
        `${right(item.index, 4)}  ${left(compactValue(item.input), 50)}  ${left(compactValue(item.answer.value, 24), 24)}  ${left(compactValue(item.solve.value, 24), 24)}`
      )
    }
  }

  console.log("")
  console.log(
    `Summary: matched ${report.summary.matched}/${report.summary.total} (${report.summary.matchRate}%)`
  )
  console.log(
    `Solve time wins: ${report.summary.solveTimeWins}/${report.summary.comparable} (${report.summary.solveTimeWinRate}%)`
  )
  console.log(
    `Solve memory wins: ${report.summary.solveMemoryWins}/${report.summary.comparable} (${report.summary.solveMemoryWinRate}%)`
  )

  console.log(`Report: ${reportPath}`)
}

main().catch((error) => {
  console.error(error && error.stack ? error.stack : String(error))
  process.exit(1)
})
