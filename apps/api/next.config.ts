import type { NextConfig } from 'next';

const config: NextConfig = {
  // Sequelize y mysql2 se cargan con require() en Node; no deben pasar por el bundler.
  serverExternalPackages: ['sequelize', 'mysql2'],
  poweredByHeader: false,
  reactStrictMode: true,
};

export default config;
