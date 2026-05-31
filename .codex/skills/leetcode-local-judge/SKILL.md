---
name: leetcode-local-judge
description: 从 LeetCode URL 或 slug 拉取题目到本地，并完整生成本地刷题所需文件：`problem.json`、`prompt.md`、`solve.js`、`answer.js`、`cases.json`。当用户提供 LeetCode 题目链接、要求生成题目、准备本地刷题、或希望 AI 生成验证程序和测试输入时使用。
---

# LeetCode Local Judge

当用户要求生成 LeetCode 题目时，默认生成完整本地刷题文件，不要停在只拉取题面和模板。除非用户明确要求运行测试，或题目目录里已经有用户写好的 `solve.js`，否则不要默认运行报告。

## 输入

优先支持：

- 完整 LeetCode 题目 URL，例如 `https://leetcode.cn/problems/elimination-game/description/`
- 题目 slug，例如 `elimination-game`

可选上下文：

- 来源站点：`leetcode-cn` 或 `leetcode-com`
- 输出目录
- 语言，默认 `javascript`
- 是否允许覆盖已有文件

## 默认完整流程

1. 从 URL 或 slug 解析：
   - `source`
   - `slug`
2. 运行 skill 自带拉题脚本：

```bash
node .codex/skills/leetcode-local-judge/scripts/fetch-problem.js '<problem-url-or-slug>' [output-dir] [lang]
```

3. 确认题目目录已生成：
   - `problem.json`
   - `prompt.md`
   - `solve.js`
4. 立即阅读 `prompt.md`、`problem.json` 和 `solve.js` 函数签名，生成 `answer.js`。
5. 立即生成 `cases.json`。
6. 报告当前状态：
   - 是否成功生成完整文件
   - `answer.js` 和 `cases.json` 是否已生成
   - 如果 `answer.js` 或 `cases.json` 的生成存在不确定性，明确指出风险

只有在用户明确要求运行测试，或当前题目已经有用户实现的 `solve.js` 时，才在仓库根目录运行：

```bash
node ./scripts/run-cases.js '<problem-dir>'
```

解释运行结果时，把 mismatch 视为 `answer.js` 和 `solve.js` 的分歧，不要直接断言某一边一定正确。

## 文件约定

### `answer.js`

- 只导出一个函数。
- 函数调用签名必须和 `solve.js` 一致。
- `answer.js` 是 AI 写的验证程序，不是官方标准答案。
- 优先写清晰、容易人工检查的实现，不要照抄用户的 `solve.js` 思路。
- 如果输入规模较小，可以写暴力验证程序。
- 如果输入规模较大，写能覆盖计划中 `cases.json` 输入的直接正确实现。

### `cases.json`

- 只保存输入，不保存 expected。
- 每个 case 是一组传给 `answer.js` 和 `solve.js` 的参数数组。
- 单个数字参数示例：`[9]`
- 两个参数示例：`[[1, 2, 3], 2]`

示例：

```json
[
  [1],
  [2],
  [9],
  [1000]
]
```

### `problem.json`

普通返回值题目保持：

```json
"judge": {
  "type": "exact"
}
```

如果题目是原地修改第一个参数，不通过返回值判断结果，设置为：

```json
"judge": {
  "type": "mutates-first-arg"
}
```

不要添加本地 runner 没有消费语义的元数据字段。

## 运行命令

拉题：

```bash
node .codex/skills/leetcode-local-judge/scripts/fetch-problem.js '<problem-url-or-slug>' [output-dir] [lang]
```

本地对比：

```bash
node ./scripts/run-cases.js '<problem-dir>'
```

## 注意

- 拉题脚本使用 Node.js `fetch` 请求 LeetCode GraphQL。
- 当前支持 `leetcode.cn` 和 `leetcode.com`。
- JavaScript 模板会被规范化为 `module.exports` 导出函数，方便本地 runner 调用。
- `fetch-problem.js` 位于 skill 目录；`run-cases.js` 位于仓库根目录的 `scripts/` 目录。
- 不要把 expected 写入 `cases.json`；runner 会在运行时分别计算 `answer.js` 和 `solve.js`。
- 当前内置 judge 类型只有 `exact` 和 `mutates-first-arg`。
- 如果 `answer.js` 或 `cases.json` 的生成存在不确定性，仍然生成草稿并在最终说明里明确指出风险。
- 用户刚生成题目时通常还没有写 `solve.js`，不要为了生成题目而立即运行报告。
