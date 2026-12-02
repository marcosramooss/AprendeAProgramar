import '@fontsource-variable/inter';
import '@fontsource/jetbrains-mono/400.css';
import '@fontsource/jetbrains-mono/600.css';
import './styles/global.css';
import './styles/pages.css';
import './styles/lesson.css';
import './styles/notes.css';

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { createBrowserRouter, createHashRouter, RouterProvider } from 'react-router-dom';
import { STATIC } from './lib/mode';
import { registerServiceWorker } from './lib/offline';
import { Layout } from './components/Layout';
import { CoursePage } from './pages/CoursePage';
import { HomePage } from './pages/HomePage';
import { LessonPage } from './pages/LessonPage';
import { NotFoundPage } from './pages/NotFoundPage';
import { NotesPage } from './pages/NotesPage';
import { PlaygroundPage } from './pages/PlaygroundPage';
import { ProgressPage } from './pages/ProgressPage';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { retry: 1, refetchOnWindowFocus: false },
  },
});

// En GitHub Pages no hay servidor que redirija las rutas: se usan rutas con #.
const router = (STATIC ? createHashRouter : createBrowserRouter)([
  {
    element: <Layout />,
    children: [
      { path: '/', element: <HomePage /> },
      { path: '/temario', element: <CoursePage /> },
      { path: '/leccion/:lessonId', element: <LessonPage /> },
      { path: '/apuntes', element: <NotesPage /> },
      { path: '/apuntes/:lessonId', element: <NotesPage /> },
      { path: '/playground', element: <PlaygroundPage /> },
      { path: '/progreso', element: <ProgressPage /> },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
]);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>
  </StrictMode>,
);

registerServiceWorker();
