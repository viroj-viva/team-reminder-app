import { useEffect, useState } from 'react';

type Route = '/' | '/admin';
const titles: Record<Route, string> = { '/': 'งานของฉัน', '/admin': 'ภาพรวม (Admin)' };

export function App() {
  const [route, setRoute] = useState<Route>(location.pathname === '/admin' ? '/admin' : '/');
  useEffect(() => {
    const on = () => setRoute(location.pathname === '/admin' ? '/admin' : '/');
    window.addEventListener('popstate', on);
    return () => window.removeEventListener('popstate', on);
  }, []);
  return (
    <main style={{ padding: 20 }}>
      <h1 style={{ fontSize: 25, margin: 0 }}>{titles[route]}</h1>
      <p style={{ color: 'var(--muted)' }}>โครงแอป (หน้าจอจริงจะมาในขั้นถัดไป)</p>
    </main>
  );
}
