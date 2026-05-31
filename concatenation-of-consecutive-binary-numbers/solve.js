/**
 * @param {number} n
 * @return {number}
 */
var concatenatedBinary = function(n) {
  if (n === 1) return 1
  let s = 1
  for (let i = 2; i <= n; i++) {
    s = s * 2 ** (Math.floor(Math.log2(i)) + 1) + i
    s = s % (10 ** 9 + 7)
  }
  return s
};

module.exports = concatenatedBinary
