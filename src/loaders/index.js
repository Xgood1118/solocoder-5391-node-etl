const JsonFileLoader = require('./jsonFileLoader');
const CsvFileLoader = require('./csvFileLoader');
const HttpLoader = require('./httpLoader');
const SqliteLoader = require('./sqliteLoader');

const loaderMap = {
  json: JsonFileLoader,
  csv: CsvFileLoader,
  http: HttpLoader,
  sqlite: SqliteLoader,
};

function createLoader(config) {
  const LoaderClass = loaderMap[config.type];
  if (!LoaderClass) {
    throw new Error(`Unknown loader type: "${config.type}". Valid types: ${Object.keys(loaderMap).join(', ')}`);
  }
  return new LoaderClass(config);
}

module.exports = { createLoader };
