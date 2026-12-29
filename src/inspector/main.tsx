import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { AudioDialInspector } from './AudioDialInspector.tsx';

const container = document.getElementById('root');

if (container) {
  createRoot(container).render(
    <StrictMode>
      <AudioDialInspector />
    </StrictMode>,
  );
}
