"use strict"

module.exports = function answer(n) {
  const mod = 1000000007
  if (n === 0) return 1
  if (n === 1) return 1

  let prev = 1
  let curr = 1
  for (let i = 2; i <= n; i++) {
    const next = (prev + curr) % mod
    prev = curr
    curr = next
  }

  return curr
}
