import { useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { setSelectedConversation, setSelectedPatient } from '../../store/slices/uiSlice';
import { formatDistanceToNow } from 'date-fns';
import { tr } from 'date-fns/locale';
import { FiTrash2 } from 'react-icons/fi';
import Badge from '../../components/common/Badge';
import Button from '../../components/common/Button';
import ChannelIcon from '../../components/common/ChannelIcon';
import SearchInput from '../../components/common/SearchInput';
import './ConversationList.css';

export default function ConversationList({ conversations, selectedId, style }) {
  const dispatch = useDispatch();
  const tempPatientNames = useSelector((state) => state.ui.tempPatientNames || {});
  const [searchQuery, setSearchQuery] = useState('');
  const [isEditing, setIsEditing] = useState(false);
  const [deletedIds, setDeletedIds] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('dental_deleted_conversations') || '[]');
    } catch {
      return [];
    }
  });

  const getPatientDisplayName = (c) => {
    return (c.patientId && tempPatientNames[c.patientId])
      || (c.id && tempPatientNames[c.id])
      || (!c.patientId || c.patientId === 'Unknown' ? tempPatientNames['Unknown'] : null)
      || c.patientName
      || 'Bilinmeyen Hasta';
  };

  const filtered = conversations
    .filter((c) => !deletedIds.includes(c.id))
    .filter((c) => {
      const name = getPatientDisplayName(c);
      return name.toLowerCase().includes(searchQuery.toLowerCase());
    });

  const handleSelect = (conversation) => {
    dispatch(setSelectedConversation(conversation.id));
    dispatch(setSelectedPatient(conversation.patientId));
  };

  const handleDelete = async (e, id) => {
    e.stopPropagation();
    if (!window.confirm('Bu konuşmayı silmek istediğinize emin misiniz?')) {
      return;
    }
    const newDeleted = [...deletedIds, id];
    setDeletedIds(newDeleted);
    try {
      localStorage.setItem('dental_deleted_conversations', JSON.stringify(newDeleted));
    } catch {}

    if (selectedId === id) {
      const remaining = filtered.filter((c) => c.id !== id);
      if (remaining.length > 0) {
        handleSelect(remaining[0]);
      } else {
        dispatch(setSelectedConversation(null));
        dispatch(setSelectedPatient(null));
      }
    }

    try {
      await fetch(`/api/conversations/${id}`, { method: 'DELETE' });
    } catch {}
  };

  const formatTime = (dateStr) => {
    try {
      const date = new Date(dateStr);
      const now = new Date();
      const diffDays = Math.floor((now - date) / (1000 * 60 * 60 * 24));

      if (diffDays === 0) {
        return date.toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' });
      } else if (diffDays === 1) {
        return 'Dün';
      } else {
        return formatDistanceToNow(date, { addSuffix: true, locale: tr });
      }
    } catch {
      return '';
    }
  };

  return (
    <div className="conversation-list" style={style}>
      <div className="conversation-list__header">
        <div className="conversation-list__header-top">
          <h2 className="conversation-list__title">Konuşmalar</h2>
          <Button
            size="sm"
            variant={isEditing ? 'danger-outline' : 'light-green'}
            onClick={() => setIsEditing((prev) => !prev)}
            id="btn-edit-conversations"
          >
            {isEditing ? 'Bitti' : 'Düzenle'}
          </Button>
        </div>
        <div className="conversation-list__search">
          <SearchInput
            value={searchQuery}
            onChange={setSearchQuery}
            placeholder="Hasta ara..."
          />
        </div>
      </div>

      <div className="conversation-list__items">
        {filtered.map((conversation) => (
          <div key={conversation.id} className="conversation-list__row">
            {isEditing && (
              <button
                className="conversation-list__delete-btn"
                type="button"
                title="Konuşmayı Sil"
                aria-label="Konuşmayı Sil"
                onClick={(e) => handleDelete(e, conversation.id)}
              >
                <FiTrash2 size={19} />
              </button>
            )}
            <div
              className={`conversation-card ${
                selectedId === conversation.id ? 'conversation-card--active' : ''
              } ${conversation.unread ? 'conversation-card--unread' : ''} ${
                isEditing ? 'conversation-card--editing' : ''
              }`}
              onClick={() => handleSelect(conversation)}
              id={`conversation-${conversation.id}`}
            >
              <div className="conversation-card__top">
                <span className="conversation-card__name" style={{ display: 'flex', alignItems: 'center' }}>
                  {getPatientDisplayName(conversation)}
                  {conversation.state?.toLowerCase() === 'closed' && (
                    <span style={{ color: '#16a34a', marginLeft: '6px', display: 'flex' }} title="Sohbet Kapatıldı">
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M22 11.08V12a10 10 10 0 1 1-5.93-9.14"></path><polyline points="22 4 12 14.01 9 11.01"></polyline></svg>
                    </span>
                  )}
                </span>
                <span className="conversation-card__time">
                  {formatTime(conversation.lastMessageTime)}
                </span>
              </div>

              <div className="conversation-card__message">
                {conversation.lastMessage}
              </div>

              <div className="conversation-card__bottom">
                <div className="conversation-card__tags">
                  {conversation.isRisky && <Badge type="riskli" />}
                </div>
                <ChannelIcon channel={conversation.channel} showLabel />
              </div>

            </div>
          </div>
        ))}

        {filtered.length === 0 && (
          <div className="conversation-list__empty">
            Sonuç bulunamadı
          </div>
        )}
      </div>
    </div>
  );
}
