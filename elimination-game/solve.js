/**
 * @param {number} n
 * @return {number}
 */
var lastRemaining = function(n) {
  if (n === 1) return 1
  const k = Math.floor(n / 2)
  return 2 * k - 2 * lastRemaining(Math.floor(k)) + 2
};

module.exports = lastRemaining
