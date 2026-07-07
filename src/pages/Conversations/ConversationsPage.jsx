import { useEffect } from 'react';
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
    { sessionId: selectedId, phone },
    { skip: !selectedId }
  );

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
    <div className="conversations-page">
      <ConversationList
        conversations={conversations || []}
        selectedId={selectedId}
      />
      <ChatArea conversation={selectedConversation} isLoading={detailLoading} />
      <PatientDetailPanel
        patientId={selectedConversation?.patientId}
        conversation={selectedConversation}
      />
      <ConversationsModals />
    </div>
  );
}
