const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

// O SQLite na Web usa WebAssembly (.wasm).
config.resolver.assetExts.push('wasm');

// Cabeçalhos exigidos pelo SQLite Web no servidor de desenvolvimento.
// Na Vercel, quem faz esse papel é o vercel.json.
config.server.enhanceMiddleware = (middleware) => {
  return (req, res, next) => {
    res.setHeader('Cross-Origin-Embedder-Policy', 'credentialless');
    res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
    middleware(req, res, next);
  };
};

module.exports = config;
