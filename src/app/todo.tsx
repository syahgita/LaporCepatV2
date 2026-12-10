import React from 'react';
import { router } from 'expo-router';
import TodoScreen from '@/screens/TodoScreen';

export default function TodoRoute(): React.JSX.Element {
  return <TodoScreen onBack={() => router.back()} />;
}
