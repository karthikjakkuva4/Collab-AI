'use client';
import { useEffect, useState, useCallback } from 'react';
// TEMP: Inline socket hook until useSocket exists
const useSocket = () => {
  const [socket, setSocket] = useState<any>(null);
  
  useEffect(() => {
    // Mock socket for testing (replace with real socket.io-client later)
    const mockSocket = {
      emit: (event: string, data: any) => console.log(`📤 ${event}:`, data),
      on: (event: string, cb: (data: any) => void) => {
        // Mock responses for testing
        if (event === 'teams:created') {
          setTimeout(() => cb({
            roomContext: 'test',
            joinUrl: 'https://teams.microsoft.com/test',
            participants: [{ id: '1', displayName: 'Test User' }]
          }), 1000);
        }
      },
      off: () => {},
      disconnect: () => {}
    };
    setSocket(mockSocket);
  }, []);
  
  return socket;
};

interface TeamsMeetingProps {
  roomContext: string;
  meetingId?: string;
  onParticipantsChange?: (participants: any[]) => void;
  className?: string;
}

interface Participant {
  id: string;
  displayName: string;
}

export const TeamsMeeting: React.FC<TeamsMeetingProps> = ({
  roomContext,
  meetingId,
  onParticipantsChange,
  className = ''
}) => {
  const [joinUrl, setJoinUrl] = useState('');
  const [participants, setParticipants] = useState<Participant[]>([]);
  const [loading, setLoading] = useState(false);
  const socket = useSocket();

  const createMeeting = useCallback(async () => {
    setLoading(true);
    try {
      const response = await fetch('http://localhost:3001/api/teams/meeting', {
        method: 'POST',
        body: JSON.stringify({ roomContext, meetingId }),
        headers: { 'Content-Type': 'application/json' }
      });
      
      if (!response.ok) {
        throw new Error('Failed to create meeting');
      }
      
      const data = await response.json();
      setJoinUrl(data.joinUrl);
    } catch (error) {
      console.error('Teams meeting creation failed:', error);
    } finally {
      setLoading(false);
    }
  }, [roomContext, meetingId]);

  // WebSocket real-time updates
  useEffect(() => {
    if (!socket) return;

    socket.emit('join-room', roomContext);

    const handleTeamsCreated = (data: any) => {
      if (data.roomContext === roomContext) {
        setJoinUrl(data.joinUrl);
        setParticipants(data.participants || []);
      }
    };

    const handleTeamsUpdate = (data: any) => {
      if (data.roomContext === roomContext) {
        setParticipants(data.participants || []);
        onParticipantsChange?.(data.participants || []);
      }
    };

    socket.on('teams:created', handleTeamsCreated);
    socket.on('teams:update', handleTeamsUpdate);
    socket.on(`teams:${roomContext}:participants`, handleTeamsUpdate);

    if (!meetingId && !joinUrl) {
      createMeeting();
    }

    return () => {
      socket.off('teams:created', handleTeamsCreated);
      socket.off('teams:update', handleTeamsUpdate);
      socket.off(`teams:${roomContext}:participants`, handleTeamsUpdate);
    };
  }, [socket, roomContext, meetingId, joinUrl, createMeeting, onParticipantsChange]);

  return (
    <div className={`teams-meeting-container ${className}`}>
      <style jsx>{`
        .teams-meeting-container {
          border: 2px solid #e2e8f0;
          border-radius: 12px;
          padding: 1.5rem;
          background: linear-gradient(135deg, #f8fafc 0%, #e2e8f0 100%);
          min-height: 200px;
          max-width: 600px;
        }
        .meeting-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          margin-bottom: 1rem;
        }
        .meeting-title {
          font-size: 1.25rem;
          font-weight: 700;
          color: #1e293b;
        }
        .start-btn {
          background: linear-gradient(135deg, #3b82f6, #1d4ed8);
          color: white;
          border: none;
          padding: 0.75rem 1.5rem;
          border-radius: 8px;
          font-weight: 600;
          cursor: pointer;
          transition: all 0.2s;
        }
        .start-btn:hover:not(:disabled) {
          transform: translateY(-2px);
          box-shadow: 0 8px 25px rgba(59, 130, 246, 0.4);
        }
        .start-btn:disabled {
          opacity: 0.6;
          cursor: not-allowed;
        }
        .teams-embed {
          width: 100%;
          height: 400px;
          border: none;
          border-radius: 8px;
          box-shadow: 0 10px 30px rgba(0, 0, 0, 0.1);
        }
        .join-link {
          display: inline-flex;
          align-items: center;
          gap: 0.5rem;
          background: linear-gradient(135deg, #10b981, #059669);
          color: white;
          padding: 1rem 1.5rem;
          text-decoration: none;
          border-radius: 8px;
          font-weight: 600;
          transition: all 0.2s;
        }
        .join-link:hover {
          transform: translateY(-2px);
          box-shadow: 0 8px 25px rgba(16, 185, 129, 0.4);
        }
        .live-participants {
          margin-top: 1rem;
          padding: 1rem;
          background: white;
          border-radius: 8px;
          border: 1px solid #e2e8f0;
        }
        .participants-title {
          margin: 0 0 0.5rem 0;
          color: #475569;
        }
        .avatar {
          display: inline-flex;
          align-items: center;
          gap: 0.5rem;
          background: linear-gradient(135deg, #3b82f6, #1d4ed8);
          color: white;
          padding: 0.5rem 1rem;
          border-radius: 20px;
          margin: 0.25rem;
          font-size: 0.875rem;
          font-weight: 500;
        }
        .loading {
          display: flex;
          align-items: center;
          gap: 0.5rem;
          color: #64748b;
        }
      `}</style>

      <div className="meeting-header">
        <h3 className="meeting-title">
          📺 {roomContext.replace(/-/g, ' ').toUpperCase()}
        </h3>
        
        {!joinUrl ? (
          <button 
            onClick={createMeeting}
            disabled={loading}
            className="start-btn"
          >
            {loading ? '⏳ Creating...' : '🎙️ Start Meeting'}
          </button>
        ) : (
          <a href={joinUrl} target="_blank" rel="noopener noreferrer" className="join-link">
            🚀 Join Meeting
          </a>
        )}
      </div>

      {!joinUrl && !loading && (
        <div className="loading">
          Ready to start meeting in {roomContext}...
        </div>
      )}

      {joinUrl && (
        <>
          <iframe 
            src={joinUrl} 
            className="teams-embed"
            allow="camera; microphone; speaker; display-capture"
            title={`${roomContext} Teams Meeting`}
          />
          
          <div className="live-participants">
            <h4 className="participants-title">
              👥 Live: {participants.length} participant(s)
            </h4>
            <div>
              {participants.length > 0 ? (
                participants.map((p: Participant) => (
                  <div key={p.id} className="avatar">
                    {p.displayName}
                  </div>
                ))
              ) : (
                <div className="avatar" style={{ opacity: 0.6 }}>
                  No participants yet
                </div>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
};
