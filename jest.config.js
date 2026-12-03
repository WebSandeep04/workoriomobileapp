module.exports = {
  preset: 'react-native',
  setupFilesAfterEnv: ['<rootDir>/__tests__/jest.setup.js'],
  testPathIgnorePatterns: ['/node_modules/', '/__tests__/__mocks__/', '/__tests__/jest.setup.js'],
  moduleNameMapper: {
    '\\.css$': '<rootDir>/__tests__/__mocks__/styleMock.js',
    '\\.(png|jpg|jpeg|gif|webp|svg)$': '<rootDir>/__tests__/__mocks__/fileMock.js',
  },
  transformIgnorePatterns: [
    'node_modules/(?!(react-native|@react-native|@react-navigation|react-redux|@reduxjs/toolkit|immer|nativewind|react-native-.*|@notifee)/)',
  ],
};
