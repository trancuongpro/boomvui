import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';

if (typeof window !== 'undefined') {
  window.addEventListener(
    'contextmenu',
    (e) => {
      e.preventDefault();
    },
    {capture: true}
  );

  window.addEventListener(
    'keydown',
    (e) => {
      const key = e.key.toLowerCase();
      const ctrlOrMeta = e.ctrlKey || e.metaKey;
      const isF12 = e.key === 'F12' || e.keyCode === 123;
      const isDevTools =
        ctrlOrMeta &&
        e.shiftKey &&
        (key === 'i' || key === 'j' || key === 'c' || key === 'k');
      const isMacDevTools =
        e.metaKey && e.altKey && (key === 'i' || key === 'j' || key === 'c' || key === 'u');
      const isViewSourceOrSave =
        ctrlOrMeta && (key === 'u' || key === 's' || key === 'p');

      if (isF12 || isDevTools || isMacDevTools || isViewSourceOrSave) {
        e.preventDefault();
        e.stopPropagation();
      }
    },
    {capture: true}
  );

  window.addEventListener(
    'dragstart',
    (e) => {
      e.preventDefault();
    },
    {capture: true}
  );
}

createRoot(document.getElementById('root')!).render(<App />);
