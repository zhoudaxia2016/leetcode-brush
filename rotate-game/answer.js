"use strict"

module.exports = function answer(nums, k) {
  const length = nums.length
  if (length === 0) return

  const steps = k % length
  const rotated = nums.slice(length - steps).concat(nums.slice(0, length - steps))

  for (let i = 0; i < length; i++) {
    nums[i] = rotated[i]
  }
}
