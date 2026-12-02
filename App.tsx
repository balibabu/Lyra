import React from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { Lyra } from './src/Lyra';
import { ToastProvider } from './src/Toast';

function App() {
  return (
    <SafeAreaProvider>
      <ToastProvider>
        <Lyra />
      </ToastProvider>
    </SafeAreaProvider>
  );
}

export default App;
