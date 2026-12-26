/* global __dirname */
const fs = require('fs');
const path = require('path');

const appJsonPath = path.resolve(__dirname, '..', 'app.json');
const packageJsonPath = path.resolve(__dirname, '..', 'package.json');
const appVersionJsonPath = path.resolve(__dirname, '..', 'assets', 'app-version.json');

const appJson = JSON.parse(fs.readFileSync(appJsonPath, 'utf8'));
const packageJson = JSON.parse(fs.readFileSync(packageJsonPath, 'utf8'));
const appVersionJson = fs.existsSync(appVersionJsonPath)
  ? JSON.parse(fs.readFileSync(appVersionJsonPath, 'utf8'))
  : {
      version: appJson.expo.version,
      storeUrl: 'https://play.google.com/store/apps/details?id=com.firefighter.helper',
      message:
        'Dostępna jest nowa wersja aplikacji FireFighter Helper. Zaktualizuj aplikację, aby korzystać z najnowszych funkcji i poprawek.',
    };

const bump = process.argv.includes('--bump');
const publish = process.argv.includes('--publish');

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

// assets/app-version.json jest aktualizowane dopiero po publikacji w Google Play
// (automatycznie przez GitHub Actions lub ręcznie przez --publish).
if (publish) {
  appVersionJson.version = appJson.expo.version;
  fs.writeFileSync(appVersionJsonPath, `${JSON.stringify(appVersionJson, null, 2)}\n`, 'utf8');
  console.log(`Opublikowano wersję w assets/app-version.json: ${appVersionJson.version}`);
} else {
  console.log(`Wersja builda (app.json / package.json): ${appJson.expo.version}`);
  console.log(`Android versionCode: ${appJson.expo.android.versionCode}`);
  console.log(`Wersja widoczna dla użytkowników (app-version.json): ${appVersionJson.version} (bez zmian do czasu publikacji w Google Play)`);
}
