const fs = require('fs');
const crypto = require('crypto');
const { getDefaultConfig, mergeConfig } = require('@react-native/metro-config');

const envFile = fs.existsSync('.env') ? fs.readFileSync('.env', 'utf8') : '';
const cacheVersion = crypto.createHash('md5').update(envFile).digest('hex');

const config = {
  cacheVersion,
};

module.exports = mergeConfig(getDefaultConfig(__dirname), config);
