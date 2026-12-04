const { existsSync, readFileSync } = require('node:fs');
const { resolve } = require('node:path');
const { parse } = require('dotenv');

const name = process.env.ENVIRONMENT ?? 'stage';
const supportedEnvironments = ['dev', 'int', 'stage', 'prod'];

if (!supportedEnvironments.includes(name)) {
  throw new Error(`Unsupported ENVIRONMENT: ${name}. Use ${supportedEnvironments.join(', ')}.`);
}

const projectRoot = resolve(__dirname, '../..');
const fileValues = {};

for (const filename of [`env.${name}`, '.env']) {
  const filePath = resolve(projectRoot, filename);
  if (existsSync(filePath)) {
    Object.assign(fileValues, parse(readFileSync(filePath)));
  }
}

const values = { ...fileValues, ...process.env };

if (!values.BASE_URL) {
  throw new Error(`BASE_URL is required. Set it in env.${name}, .env, or the shell.`);
}

let baseURL;
try {
  const url = new URL(values.BASE_URL);
  if (!['http:', 'https:'].includes(url.protocol)) {
    throw new Error('Unsupported protocol');
  }
  baseURL = url.href;
} catch {
  throw new Error('BASE_URL must be an absolute HTTP or HTTPS URL.');
}

module.exports = { environment: { name, baseURL } };
