/**
 * @param {number} n
 * @return {number}
 */
var hammingWeight = function(n) {
  let s = 0
  while (n > 0) {
    s += (n % 2)
    n = Math.floor(n / 2)
  }
  return s
};

module.exports = hammingWeight
