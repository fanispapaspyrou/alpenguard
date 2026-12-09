import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '../styles.css';
import './planner.css';
import { Planner } from './Planner';

createRoot(document.getElementById('root')!).render(<StrictMode><Planner /></StrictMode>);
