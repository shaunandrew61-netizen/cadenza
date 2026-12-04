import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import { initAutoAppUpdater } from './utils/appUpdate';
import { syncDynamicSeoTags } from './utils/seo';

syncDynamicSeoTags();
initAutoAppUpdater();

createRoot(document.getElementById('root')!).render(<App />);
