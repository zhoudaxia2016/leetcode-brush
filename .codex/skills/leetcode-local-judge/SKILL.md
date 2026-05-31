---
name: leetcode-local-judge
description: 从 LeetCode URL 或 slug 拉取题目到本地，生成本地对比所需的 `answer.js` 和 `cases.json`，并用 `run-cases.js` 对比 `solve.js` 与 `answer.js`。当用户要求生成 LeetCode 题目、提供 LeetCode 题目链接、让 AI 写验证程序、或生成本地测试输入时使用。
---

# LeetCode Local Judge

当用户想把 LeetCode 题目拉到本地，或准备本地 `answer.js` 与 `solve.js` 对比流程时，使用这个 skill。

## 输入

优先支持这两种形式：

- 完整 LeetCode 题目 URL，例如 `https://leetcode.cn/problems/elimination-game/description/`
- 题目 slug，例如 `elimination-game`

可选上下文：

- 来源站点：`leetcode-cn` 或 `leetcode-com`
- 输出目录
- 语言，默认 `javascript`
- 是否允许覆盖已有文件

## 流程

### 拉取题目

1. 从 URL 或 slug 解析：
   - `source`
   - `slug`
2. 运行 `scripts/fetch-problem.sh`。
3. 确认生成文件：
   - `problem.json`
   - `prompt.md`
   - `solve.js`

### 生成 Answer 和 Cases

当用户要求生成本地测试、生成 `answer.js`，或让题目可以被 `run-cases.js` 运行时，执行这个流程。

1. 阅读题目目录里的 `prompt.md`、`problem.json` 和现有 `solve.js` 函数签名。
2. 创建 `answer.js`。
   - 只导出一个函数。
   - 函数调用签名必须和 `solve.js` 一致。
   - `answer.js` 是 AI 写的验证程序，不是官方标准答案。
   - 优先写清晰、容易人工检查的实现，不要照抄用户的 `solve.js` 思路。
   - 如果输入规模较小，可以写暴力验证程序。
   - 如果输入规模较大，写能覆盖计划中 `cases.json` 输入的直接正确实现。
3. 创建 `cases.json`。
   - 只保存输入，不保存 expected。
   - 每个 case 是一组传给 `answer.js` 和 `solve.js` 的参数数组。
   - 单个数字参数示例：`[9]`
   - 两个参数示例：`[[1, 2, 3], 2]`
4. 如果题目是原地修改第一个参数，不通过返回值判断结果，把 `problem.json` 设置为：

```json
"judge": {
  "type": "mutates-first-arg"
}
```

其它普通返回值题目保持：

```json
"judge": {
  "type": "exact"
}
```

5. 运行：

```bash
node scripts/run-cases.js '<problem-dir>'
```

6. 解释结果时，把 mismatch 视为 `answer.js` 和 `solve.js` 的分歧，不要直接断言某一边一定正确。

## 命令

```bash
bash .codex/skills/leetcode-local-judge/scripts/fetch-problem.sh '<problem-url-or-slug>' [output-dir] [lang]
```

示例：

```bash
bash .codex/skills/leetcode-local-judge/scripts/fetch-problem.sh 'https://leetcode.cn/problems/elimination-game/description/'
bash .codex/skills/leetcode-local-judge/scripts/fetch-problem.sh 'elimination-game' 'elimination-game' 'javascript'
```

## 注意

- 拉题脚本优先使用 LeetCode GraphQL。
- 当前支持 `leetcode.cn` 和 `leetcode.com`。
- JavaScript 模板会被规范化为 `module.exports` 导出函数，方便本地 runner 调用。
- 不要添加本地 runner 没有消费语义的元数据字段。
- 不要把 expected 写入 `cases.json`；runner 会在运行时分别计算 `answer.js` 和 `solve.js`。
- 当前内置 judge 类型只有 `exact` 和 `mutates-first-arg`。
