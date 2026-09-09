import { useEffect, useState, useRef } from 'react';
import { useSelector, useDispatch } from 'react-redux';
import { useGetConversationsQuery, useGetConversationByIdQuery } from '../../store/api/apiSlice';
import { setSelectedConversation, setSelectedPatient } from '../../store/slices/uiSlice';
import ConversationList from './ConversationList';
import ChatArea from './ChatArea';
import PatientDetailPanel from './PatientDetailPanel';
import ConversationsModals from './ConversationsModals';
import './ConversationsPage.css';

export default function ConversationsPage() {
  const dispatch = useDispatch();
  const { data: conversations, isLoading: listLoading } = useGetConversationsQuery();
  const selectedId = useSelector((state) => state.ui.selectedConversationId);

  const selectedConversationFromList = conversations?.find((c) => c.id === selectedId);
  const phone = selectedConversationFromList?.patientId;

  // Auto-select first conversation once conversations are loaded
  useEffect(() => {
    if (conversations && conversations.length > 0 && !selectedId) {
      dispatch(setSelectedConversation(conversations[0].id));
      dispatch(setSelectedPatient(conversations[0].patientId));
    }
  }, [conversations, selectedId, dispatch]);

  const { data: selectedConversation, isLoading: detailLoading } = useGetConversationByIdQuery(
    { sessionId: selectedId, phone, lastSeen: selectedConversationFromList?.lastMessageTime },
    { skip: !selectedId }
  );

  // Horizontal resizing state
  const [leftWidth, setLeftWidth] = useState(() => {
    try {
      const saved = localStorage.getItem('taffs_conv_list_width');
      return saved ? Math.max(180, Math.min(500, parseInt(saved, 10))) : 280;
    } catch {
      return 280;
    }
  });

  const [rightWidth, setRightWidth] = useState(() => {
    try {
      const saved = localStorage.getItem('taffs_patient_panel_width');
      return saved ? Math.max(240, Math.min(600, parseInt(saved, 10))) : 340;
    } catch {
      return 340;
    }
  });

  const [resizingSide, setResizingSide] = useState(null); // 'left' | 'right' | null
  const resizeRef = useRef({ startX: 0, startWidth: 0 });

  const handleMouseDownLeft = (e) => {
    e.preventDefault();
    setResizingSide('left');
    resizeRef.current = { startX: e.clientX, startWidth: leftWidth };
  };

  const handleMouseDownRight = (e) => {
    e.preventDefault();
    setResizingSide('right');
    resizeRef.current = { startX: e.clientX, startWidth: rightWidth };
  };

  const handleResetWidth = (side) => {
    if (side === 'left') {
      setLeftWidth(280);
      try { localStorage.setItem('taffs_conv_list_width', '280'); } catch {}
    } else {
      setRightWidth(340);
      try { localStorage.setItem('taffs_patient_panel_width', '340'); } catch {}
    }
  };

  useEffect(() => {
    if (!resizingSide) return;

    const handleMouseMove = (e) => {
      const { startX, startWidth } = resizeRef.current;
      const delta = e.clientX - startX;
      const windowWidth = window.innerWidth;

      if (resizingSide === 'left') {
        const maxAllowed = Math.max(250, windowWidth - rightWidth - 320);
        const newWidth = Math.min(Math.min(500, maxAllowed), Math.max(180, startWidth + delta));
        setLeftWidth(newWidth);
      } else if (resizingSide === 'right') {
        const maxAllowed = Math.max(250, windowWidth - leftWidth - 320);
        const newWidth = Math.min(Math.min(600, maxAllowed), Math.max(220, startWidth - delta));
        setRightWidth(newWidth);
      }
    };

    const handleMouseUp = () => {
      setResizingSide((prev) => {
        if (prev === 'left') {
          setLeftWidth((w) => {
            try { localStorage.setItem('taffs_conv_list_width', String(w)); } catch {}
            return w;
          });
        } else if (prev === 'right') {
          setRightWidth((w) => {
            try { localStorage.setItem('taffs_patient_panel_width', String(w)); } catch {}
            return w;
          });
        }
        return null;
      });
    };

    document.addEventListener('mousemove', handleMouseMove);
    document.addEventListener('mouseup', handleMouseUp);

    return () => {
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
    };
  }, [resizingSide, leftWidth, rightWidth]);

  if (listLoading) {
    return (
      <div className="conversations-page">
        <div className="conversations-page__loading">
          <div className="loading-spinner"></div>
          <span>Konuşmalar yükleniyor...</span>
        </div>
      </div>
    );
  }

  return (
    <div
      className={`conversations-page ${resizingSide ? 'is-resizing' : ''}`}
      style={{
        '--conversation-list-width': `${leftWidth}px`,
        '--patient-panel-width': `${rightWidth}px`,
      }}
    >
      <ConversationList
        conversations={conversations || []}
        selectedId={selectedId}
        style={{ width: `${leftWidth}px` }}
      />

      <div
        className={`conversations-resizer ${resizingSide === 'left' ? 'is-dragging' : ''}`}
        onMouseDown={handleMouseDownLeft}
        onDoubleClick={() => handleResetWidth('left')}
        title="Genişliği ayarlamak için sürükleyin (Sıfırlamak için çift tıklayın)"
      />

      <ChatArea conversation={selectedConversation} isLoading={detailLoading} />

      <div
        className={`conversations-resizer ${resizingSide === 'right' ? 'is-dragging' : ''}`}
        onMouseDown={handleMouseDownRight}
        onDoubleClick={() => handleResetWidth('right')}
        title="Genişliği ayarlamak için sürükleyin (Sıfırlamak için çift tıklayın)"
      />

      <PatientDetailPanel
        patientId={selectedConversation?.patientId || phone}
        conversation={selectedConversation || selectedConversationFromList}
        style={{ width: `${rightWidth}px` }}
      />

      <ConversationsModals />
    </div>
  );
}
