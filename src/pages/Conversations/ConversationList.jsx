import { useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { setSelectedConversation, setSelectedPatient } from '../../store/slices/uiSlice';
import { formatDistanceToNow } from 'date-fns';
import { tr } from 'date-fns/locale';
import Badge from '../../components/common/Badge';
import ChannelIcon from '../../components/common/ChannelIcon';
import SearchInput from '../../components/common/SearchInput';
import './ConversationList.css';

export default function ConversationList({ conversations, selectedId }) {
  const dispatch = useDispatch();
  const tempPatientNames = useSelector((state) => state.ui.tempPatientNames || {});
  const [searchQuery, setSearchQuery] = useState('');

  const filtered = conversations.filter((c) => {
    const name = tempPatientNames[c.patientId] || c.patientName;
    return name.toLowerCase().includes(searchQuery.toLowerCase());
  });

  const handleSelect = (conversation) => {
    dispatch(setSelectedConversation(conversation.id));
    dispatch(setSelectedPatient(conversation.patientId));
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
    <div className="conversation-list">
      <div className="conversation-list__header">
        <h2 className="conversation-list__title">Konuşmalar</h2>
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
          <div
            key={conversation.id}
            className={`conversation-card ${
              selectedId === conversation.id ? 'conversation-card--active' : ''
            } ${conversation.unread ? 'conversation-card--unread' : ''}`}
            onClick={() => handleSelect(conversation)}
            id={`conversation-${conversation.id}`}
          >
            <div className="conversation-card__top">
              <span className="conversation-card__name" style={{ display: 'flex', alignItems: 'center' }}>
                {tempPatientNames[conversation.patientId] || conversation.patientName}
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
