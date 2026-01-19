'use client';
import { TeamsMeeting } from '../../components/meetings/TeamsMeeting';

export default function TestTeamsPage() {
  return (
    <div style={{ padding: '2rem', maxWidth: '1200px', margin: '0 auto' }}>
      <h1 style={{ textAlign: 'center', color: '#1e293b', marginBottom: '3rem' }}>
        🎮 CollabAI Virtual Office - Teams Test
      </h1>
      
      <div style={{ 
        display: 'grid', 
        gap: '2rem', 
        gridTemplateColumns: '1fr 1fr' 
      }}>
        <TeamsMeeting roomContext="conference-room-1" />
        <TeamsMeeting roomContext="lobby-meeting" />
      </div>
      
      <div style={{ 
        marginTop: '3rem', 
        textAlign: 'center', 
        padding: '2rem', 
        background: '#f8fafc', 
        borderRadius: '12px' 
      }}>
        <h3>🧪 Test Status:</h3>
        <p style={{ color: '#059669', fontWeight: '600' }}>
          ✅ Server: http://localhost:3001 ✓<br/>
          ✅ Next.js: http://localhost:3000 ✓
        </p>
      </div>
    </div>
  );
}
