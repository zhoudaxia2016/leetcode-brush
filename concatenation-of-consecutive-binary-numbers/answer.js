"use strict"

module.exports = function answer(n) {
  const mod = 1000000007
  let result = 0

  for (let i = 1; i <= n; i++) {
    const bitLength = i.toString(2).length
    result = (result * 2 ** bitLength + i) % mod
  }

  return result
}
