// Polyfill crypto.randomUUID

if (!crypto.randomUUID) {

  crypto.randomUUID = () => {

    return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, c => {

      const r = Math.random() * 16 | 0;

      const v = c === "x" ? r : (r & 0x3 | 0x8);

      return v.toString(16);

    });

  };

}

import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './styles/global.css';
import './styles/mobile.css';
import './styles/icedecks.css';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
