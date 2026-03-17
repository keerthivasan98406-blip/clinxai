import React from 'react';
import { SafeAreaView, StyleSheet, View } from 'react-native';
import ChatScreen from './screens/ChatScreen';

// Hide console messages in production
if (typeof window !== 'undefined') {
  const noop = () => {};
  console.log = noop;
  console.warn = noop;
  console.error = noop;
  console.info = noop;
  console.debug = noop;
}

export default function App() {
  return (
    <View style={styles.container}>
      <SafeAreaView style={styles.container}>
        <ChatScreen />
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0A0F1C',
  },
});
