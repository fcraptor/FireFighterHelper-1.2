module.exports = ({ config }) => {
  const isDev = process.env.APP_VARIANT === 'development';
  if (!isDev) {
    return config;
  }

  return {
    ...config,
    name: 'FireFighter Helper Dev',
    scheme: 'firefighter-helper-dev',
    android: {
      ...config.android,
      package: 'com.firefighter.helper.dev',
    },
    ios: {
      ...config.ios,
      bundleIdentifier: 'com.firefighter.helper.dev',
    },
  };
};
