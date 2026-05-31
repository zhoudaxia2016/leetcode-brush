"use strict"

module.exports = function answer(n) {
  let count = 0
  let value = n >>> 0

  while (value > 0) {
    count += value & 1
    value >>>= 1
  }

  return count
}
