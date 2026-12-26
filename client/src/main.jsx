import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import './style.css';
import './polish.css';

const container = document.getElementById('root');
createRoot(container).render(<App />);

if (import.meta.env.PROD && 'serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js');
