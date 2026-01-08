'use client';

import type { FC } from 'react';

const HomePage: FC = () => {
  return (
    <div style={{ padding: '24px', fontFamily: 'system-ui, -apple-system' }}>
      <h1>🚀 CollabAI Hub</h1>
      <p>Real-time collaborative workspace with AI superpowers</p>
      <div style={{ marginTop: '20px', color: '#666' }}>
        <p>✅ Frontend running on port 3000</p>
        <p>✅ Backend API running on port 3001</p>
        <p>✅ Ready for development</p>
      </div>
    </div>
  );
};

export default HomePage;
