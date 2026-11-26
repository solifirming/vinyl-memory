import { useEffect, useState } from 'react';
import { CreatePage } from './pages/CreatePage';
import { DemoPage } from './pages/DemoPage';
import { EditPage } from './pages/EditPage';
import { ViewAlbumPage } from './pages/ViewAlbumPage';

export function App() {
  const [pathname, setPathname] = useState(() =>
    typeof window !== 'undefined' ? window.location.pathname : '/',
  );

  useEffect(() => {
    const onPop = () => setPathname(window.location.pathname);
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const navigate = (path: string) => {
    if (path === pathname) return;
    window.history.pushState(null, '', path);
    setPathname(path);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const normalized = pathname.replace(/\/+$/, '') || '/';

  if (normalized === '/') {
    return <DemoPage onNavigate={navigate} />;
  }

  if (normalized === '/create') {
    return <CreatePage onNavigate={navigate} />;
  }

  const viewMatch = normalized.match(/^\/r\/([^/]+)$/);
  if (viewMatch) {
    return <ViewAlbumPage slug={viewMatch[1]} onNavigate={navigate} />;
  }

  const editMatch = normalized.match(/^\/edit\/([^/]+)$/);
  if (editMatch) {
    return <EditPage slug={editMatch[1]} onNavigate={navigate} />;
  }

  return <DemoPage onNavigate={navigate} />;
}

export default App;
