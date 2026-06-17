const fs = require('fs');
const path = require('path');
const yaml = require('js-yaml');

function loadPipelines(configPath) {
  const resolved = path.resolve(configPath);
  if (!fs.existsSync(resolved)) {
    console.warn(`Config file not found: ${resolved}, returning empty pipeline list`);
    return [];
  }

  const raw = fs.readFileSync(resolved, 'utf8');
  const docs = yaml.loadAll(raw, null, { schema: yaml.DEFAULT_SCHEMA });

  return docs.filter(doc => doc && doc.name);
}

module.exports = { loadPipelines };
