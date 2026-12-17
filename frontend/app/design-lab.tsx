import React from 'react';
import { Redirect } from 'expo-router';

// Riff Design Lab — DEVELOPMENT ONLY.
// Open on a dev build with the deep link:  musicleague://design-lab
//
// In production bundles __DEV__ is the literal `false`, so Metro folds the
// conditional below and the lab module (and its mock assets) are never
// bundled; the route only redirects to the app's normal entry.
// eslint-disable-next-line @typescript-eslint/no-require-imports
const DesignLab: React.ComponentType | null = __DEV__ ? require('../src/dev/DesignLab').default : null;

export default function DesignLabRoute() {
  if (!DesignLab) return <Redirect href="/" />;
  return <DesignLab />;
}
