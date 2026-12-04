import '@fontsource-variable/schibsted-grotesk';
import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { installDemo } from './demo/demo';
import './index.css';
import './styles/motion.css';

// Poza Electronem (np. podgląd na GitHub Pages) podstawia przykładowe dane.
installDemo();

createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
