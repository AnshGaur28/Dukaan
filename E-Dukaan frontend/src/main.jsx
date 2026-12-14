import { StrictMode, Suspense } from 'react';
import { createRoot } from 'react-dom/client';
import { Provider } from 'react-redux';
import { RouterProvider } from 'react-router/dom';
import { createRouter } from './app/router';
import { createStore } from './app/store';
import { PageLoader } from './components/ui';
import './index.css';

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <Provider store={createStore()}>
      <Suspense fallback={<PageLoader />}>
        <RouterProvider router={createRouter()} />
      </Suspense>
    </Provider>
  </StrictMode>,
);
