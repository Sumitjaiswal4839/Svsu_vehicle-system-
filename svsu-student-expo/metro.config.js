const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

config.resolver.resolveRequest = (context, moduleName, platform) => {
  const moduleNameBase = moduleName.split('/').pop();
  const productionModules = {
    demoData: 'demoData.production',
    testMode: 'testMode.production',
  };
  if (process.env.NODE_ENV === 'production' && productionModules[moduleNameBase]) {
    const productionModuleName = moduleName.replace(
      new RegExp(`${moduleNameBase}$`),
      productionModules[moduleNameBase]
    );
    return context.resolveRequest(context, productionModuleName, platform);
  }

  return context.resolveRequest(context, moduleName, platform);
};

module.exports = config;
