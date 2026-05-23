/**
 * @param {number} num
 * @return {number}
 */
var trainWays = function(n) {
  if (n === 0) return 1
  if (n === 1) return 1
  let s1 = 1, s2 = 1
  for (let i = 0; i <= n - 2; i ++) {
    let b = (s1 + s2) % 1000000007 
    s1 = s2
    s2 = b
  }
  return s2
}

module.exports = trainWays
