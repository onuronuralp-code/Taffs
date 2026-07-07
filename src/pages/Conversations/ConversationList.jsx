import { useState } from 'react';
import { useDispatch } from 'react-redux';
import { setSelectedConversation, setSelectedPatient } from '../../store/slices/uiSlice';
import { formatDistanceToNow } from 'date-fns';
import { tr } from 'date-fns/locale';
import Badge from '../../components/common/Badge';
import ChannelIcon from '../../components/common/ChannelIcon';
import SearchInput from '../../components/common/SearchInput';
import './ConversationList.css';

export default function ConversationList({ conversations, selectedId }) {
  const dispatch = useDispatch();
  const [searchQuery, setSearchQuery] = useState('');

  const filtered = conversations.filter((c) =>
    c.patientName.toLowerCase().includes(searchQuery.toLowerCase())
  );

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
              <span className="conversation-card__name">
                {conversation.patientName}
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
                <Badge type={conversation.patientType} />
                {conversation.isRisky && <Badge type="riskli" />}
              </div>
              <ChannelIcon channel={conversation.channel} showLabel />
            </div>

            {conversation.actionNeeded && (
              <div className="conversation-card__action">
                {conversation.actionNeeded}
              </div>
            )}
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
