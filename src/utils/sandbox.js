const vm = require('vm');

function executeInSandbox(fnString, context = {}, timeout = 5000) {
  const sandbox = {
    Math, Date, JSON, String, Number, Boolean, Array, Object,
    Map, Set, RegExp, Error, TypeError, RangeError,
    parseInt, parseFloat, isNaN, isFinite,
    encodeURIComponent, decodeURIComponent, encodeURI, decodeURI,
    ...context,
  };

  try {
    const script = new vm.Script(`(${fnString})(row)`, { filename: 'sandbox.js' });
    const contextObj = vm.createContext(sandbox);
    const result = script.runInContext(contextObj, { timeout });
    return result;
  } catch (err) {
    return undefined;
  }
}

module.exports = { executeInSandbox };
