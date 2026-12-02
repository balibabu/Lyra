require('dotenv').config({ quiet: true });

module.exports = {
  presets: ['module:@react-native/babel-preset'],
  plugins: [
    [
      'module:babel-plugin-transform-inline-environment-variables',
      { include: ['GEMINI_API_KEY'] },
    ],
  ],
};
