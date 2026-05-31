"use strict"

const http = require("http")
const tls = require("tls")

const QUESTION_QUERY = `
query questionData($titleSlug: String!) {
  question(titleSlug: $titleSlug) {
    questionFrontendId
    title
    titleSlug
    translatedTitle
    content
    translatedContent
    difficulty
    codeSnippets {
      langSlug
      code
    }
    sampleTestCase
    exampleTestcases
    topicTags {
      name
      slug
    }
  }
}
`

function getProxyUrl() {
  return (
    process.env.HTTPS_PROXY ||
    process.env.https_proxy ||
    process.env.ALL_PROXY ||
    process.env.all_proxy ||
    ""
  )
}

function decodeChunkedBody(buffer) {
  let offset = 0
  const chunks = []

  while (offset < buffer.length) {
    const lineEnd = buffer.indexOf("\r\n", offset)
    if (lineEnd === -1) break

    const sizeText = buffer.slice(offset, lineEnd).toString("ascii").split(";")[0]
    const size = Number.parseInt(sizeText, 16)
    if (!Number.isFinite(size)) {
      throw new Error(`Invalid chunk size: ${sizeText}`)
    }
    if (size === 0) break

    const chunkStart = lineEnd + 2
    const chunkEnd = chunkStart + size
    chunks.push(buffer.slice(chunkStart, chunkEnd))
    offset = chunkEnd + 2
  }

  return Buffer.concat(chunks).toString("utf8")
}

function parseHttpResponse(buffer) {
  const headerEnd = buffer.indexOf("\r\n\r\n")
  if (headerEnd === -1) {
    throw new Error("Invalid HTTP response")
  }

  const headerText = buffer.slice(0, headerEnd).toString("utf8")
  const body = buffer.slice(headerEnd + 4)
  const lines = headerText.split("\r\n")
  const statusMatch = lines[0].match(/^HTTP\/\d(?:\.\d)?\s+(\d+)/)
  const status = statusMatch ? Number(statusMatch[1]) : 0
  const headers = Object.create(null)

  for (const line of lines.slice(1)) {
    const colon = line.indexOf(":")
    if (colon === -1) continue
    headers[line.slice(0, colon).trim().toLowerCase()] = line.slice(colon + 1).trim()
  }

  const text = headers["transfer-encoding"] &&
    headers["transfer-encoding"].toLowerCase().includes("chunked")
    ? decodeChunkedBody(body)
    : body.toString("utf8")

  return {
    status,
    headers,
    text
  }
}

function requestViaHttpProxy(endpoint, body, proxyUrl) {
  return new Promise((resolve, reject) => {
    const target = new URL(endpoint)
    const proxy = new URL(proxyUrl)
    const proxyPort = Number(proxy.port || 80)

    const connectReq = http.request({
      host: proxy.hostname,
      port: proxyPort,
      method: "CONNECT",
      path: `${target.hostname}:443`,
      headers: {
        Host: `${target.hostname}:443`
      }
    })

    connectReq.once("connect", (res, socket) => {
      if (res.statusCode !== 200) {
        socket.destroy()
        reject(new Error(`Proxy CONNECT failed: ${res.statusCode}`))
        return
      }

      const secureSocket = tls.connect({
        socket,
        servername: target.hostname
      })

      const requestBody = Buffer.from(body)
      const requestText = [
        `POST ${target.pathname || "/"} HTTP/1.1`,
        `Host: ${target.hostname}`,
        "Content-Type: application/json",
        `Content-Length: ${requestBody.length}`,
        "Connection: close",
        "",
        ""
      ].join("\r\n")
      const chunks = []

      secureSocket.once("secureConnect", () => {
        secureSocket.write(requestText)
        secureSocket.write(requestBody)
      })
      secureSocket.on("data", (chunk) => chunks.push(chunk))
      secureSocket.once("end", () => {
        try {
          resolve(parseHttpResponse(Buffer.concat(chunks)))
        } catch (error) {
          reject(error)
        }
      })
      secureSocket.once("error", reject)
    })

    connectReq.once("error", reject)
    connectReq.end()
  })
}

async function requestJson(endpoint, body) {
  const proxyUrl = getProxyUrl()

  if (proxyUrl) {
    const response = await requestViaHttpProxy(endpoint, body, proxyUrl)
    if (response.status < 200 || response.status >= 300) {
      throw new Error(`LeetCode GraphQL request failed via proxy: ${response.status}`)
    }
    return JSON.parse(response.text)
  }

  const response = await fetch(endpoint, {
    method: "POST",
    headers: {
      "content-type": "application/json"
    },
    body
  })

  if (!response.ok) {
    throw new Error(`LeetCode GraphQL request failed: ${response.status} ${response.statusText}`)
  }

  return response.json()
}

function parseInput(raw) {
  if (!raw) {
    throw new Error("Missing problem URL or slug")
  }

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

function getEndpoint(source) {
  if (source === "leetcode-cn") return "https://leetcode.cn/graphql/"
  if (source === "leetcode-com") return "https://leetcode.com/graphql/"
  throw new Error(`Unsupported source: ${source}`)
}

async function fetchProblem(source, slug) {
  const payload = await requestJson(
    getEndpoint(source),
    JSON.stringify({
      operationName: "questionData",
      variables: { titleSlug: slug },
      query: QUESTION_QUERY
    })
  )
  if (payload.errors && payload.errors.length > 0) {
    throw new Error(payload.errors.map((item) => item.message).join("; "))
  }

  if (!payload.data || !payload.data.question) {
    throw new Error(`Problem not found for slug: ${slug}`)
  }

  return payload.data.question
}

module.exports = {
  fetchProblem,
  parseInput
}
