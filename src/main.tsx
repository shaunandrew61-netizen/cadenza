import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import { initAutoAppUpdater } from './utils/appUpdate';

initAutoAppUpdater();

createRoot(document.getElementById('root')!).render(<App />);
