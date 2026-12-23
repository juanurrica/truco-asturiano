import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App.jsx';
import '@fontsource/fredoka/500.css';
import '@fontsource/fredoka/600.css';
import '@fontsource/fredoka/700.css';
import '@fontsource/nunito/400.css';
import '@fontsource/nunito/600.css';
import '@fontsource/nunito/700.css';
import './styles.css';
import { registerSW } from 'virtual:pwa-register';

// Aviso de versión nueva (para que el iPhone no se quede con la vieja)
const actualizar = registerSW({
  onNeedRefresh() {
    window.__trucoActualizar = actualizar;
    window.dispatchEvent(new Event('truco:version-nueva'));
  },
});

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </React.StrictMode>
);
