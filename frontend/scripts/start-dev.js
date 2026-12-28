const { spawn } = require('child_process');

const extraArgs = process.argv.slice(2);
const child = spawn('npx', ['expo', 'start', '--dev-client', ...extraArgs], {
  stdio: 'inherit',
  shell: true,
  env: {
    ...process.env,
    APP_VARIANT: 'development',
  },
});

child.on('exit', (code) => {
  process.exit(code ?? 0);
});
