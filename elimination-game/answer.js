"use strict"

module.exports = function answer(n) {
  let head = 1
  let step = 1
  let remaining = n
  let leftToRight = true

  while (remaining > 1) {
    if (leftToRight || remaining % 2 === 1) {
      head += step
    }
    remaining = Math.floor(remaining / 2)
    step *= 2
    leftToRight = !leftToRight
  }

  return head
}
