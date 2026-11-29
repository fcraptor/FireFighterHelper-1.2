const fs = require('fs');
const path = require('path');

const appJsonPath = path.resolve(__dirname, '..', 'app.json');
const packageJsonPath = path.resolve(__dirname, '..', 'package.json');

const appJson = JSON.parse(fs.readFileSync(appJsonPath, 'utf8'));
const packageJson = JSON.parse(fs.readFileSync(packageJsonPath, 'utf8'));

const bump = process.argv.includes('--bump');

if (bump) {
  const parts = String(appJson.expo.version).split('.').map(Number);
  if (parts.length !== 3 || parts.some((part) => !Number.isInteger(part))) {
    throw new Error(`Nieprawidłowy format wersji: ${appJson.expo.version}`);
  }

  parts[2] += 1;
  appJson.expo.version = parts.join('.');

  const currentVersionCode = Number(appJson.expo.android?.versionCode ?? 0);
  appJson.expo.android.versionCode = currentVersionCode + 1;
}

packageJson.version = appJson.expo.version;

fs.writeFileSync(appJsonPath, `${JSON.stringify(appJson, null, 2)}\n`, 'utf8');
fs.writeFileSync(packageJsonPath, `${JSON.stringify(packageJson, null, 2)}\n`, 'utf8');

console.log(`Wersja aplikacji: ${appJson.expo.version}`);
console.log(`Android versionCode: ${appJson.expo.android.versionCode}`);
