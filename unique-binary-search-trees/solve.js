/**
 * @param {number} n
 * @return {number}
 */
let table = []
var numTrees = function(n) {
  if (n === 1 || n === 0) return 1
  if (table[n]) return table[n]
  let s = 0
  for (let i = 0; i <= n - 1; i++) {
    s += (numTrees(n - 1 - i) * numTrees(i))
  }
  table[n] = s
  return s
};

module.exports = numTrees
