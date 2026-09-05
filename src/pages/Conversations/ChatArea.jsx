import { useState, useEffect, useRef } from 'react';
import { useForm } from 'react-hook-form';
import { useDispatch, useSelector } from 'react-redux';
import {
  useSendMessageMutation,
  useCloseSessionMutation,
  useUpdatePatientNameMutation,
  useGetConversationSummaryQuery,
  useUploadSessionImageMutation,
} from '../../store/api/apiSlice';
import { openModal, addSentMessage, addTempPatientName } from '../../store/slices/uiSlice';
import { FiSend, FiUserPlus, FiRefreshCw, FiEdit3, FiCalendar, FiCheck, FiFileText, FiDownload, FiImage } from 'react-icons/fi';
import Avatar from '../../components/common/Avatar';
import ChannelIcon from '../../components/common/ChannelIcon';
import Button from '../../components/common/Button';
import './ChatArea.css';

export default function ChatArea({ conversation, isLoading }) {
  const dispatch = useDispatch();
  const sentMessages = useSelector((state) => state.ui.sentMessages);
  const tempPatientNames = useSelector((state) => state.ui.tempPatientNames || {});
  
  const [sendMessage] = useSendMessageMutation();
  const [closeSession] = useCloseSessionMutation();
  const [updatePatientName] = useUpdatePatientNameMutation();
  const [uploadImage, { isLoading: isUploadingImage }] = useUploadSessionImageMutation();
  const imageInputRef = useRef(null);
  const { register, handleSubmit, reset } = useForm();

  const { data: summaryData, isLoading: isSummaryLoading } = useGetConversationSummaryQuery(conversation?.id, {
    skip: !conversation?.id,
  });

  const [localMessages, setLocalMessages] = useState([]);
  const [isEditingName, setIsEditingName] = useState(false);
  const [newName, setNewName] = useState('');

  useEffect(() => {
    setLocalMessages([]);
  }, [conversation?.messages]);

  useEffect(() => {
    const handleDemoMsg = (e) => {
      const detail = e.detail;
      // Support both old (string) and new (object) format
      const msgText = typeof detail === 'string' ? detail : (detail?.text || '');
      const attachments = typeof detail === 'object' ? (detail?.attachments || []) : [];
      setLocalMessages(prev => [
        ...prev,
        {
          id: 'local-demo-' + Date.now(),
          sender: 'Hasta',
          senderType: 'patient',
          channel: 'whatsapp',
          content: msgText,
          attachments,
          time: new Date().toISOString()
        }
      ]);
    };
    
    window.addEventListener('demoMessageSent', handleDemoMsg);
    return () => window.removeEventListener('demoMessageSent', handleDemoMsg);
  }, []);

  const onSubmit = async (data) => {
    if (!data.message.trim()) return;
    
    const msgText = data.message;
    reset();
    
    // Add message locally for immediate UI responsiveness
    setLocalMessages(prev => [
      ...prev,
      {
        id: 'local-' + Date.now(),
        sender: 'Admin',
        senderType: 'staff',
        channel: 'web',
        content: msgText,
        time: new Date().toISOString()
      }
    ]);

    dispatch(addSentMessage(msgText));

    try {
      await sendMessage({
        conversationId: conversation?.id,
        message: msgText,
        phone: conversation?.patientId,
      }).unwrap();
    } catch (err) {
      console.error('Mesaj gönderim hatası:', err);
    }
  };

  const handleImageUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file || !conversation?.id) return;
    const formData = new FormData();
    formData.append('file', file);
    formData.append('caption', file.name);
    try {
      await uploadImage({ sessionId: conversation.id, formData }).unwrap();
      alert('Görsel oturuma başarıyla yüklendi!');
    } catch (err) {
      alert(`Görsel yüklenemedi: ${err?.data?.detail || err.message}`);
    }
    if (imageInputRef.current) imageInputRef.current.value = '';
  };

  if (isLoading) {
    return (
      <div className="chat-area">
        <div className="chat-area__loading" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%', gap: '10px' }}>
          <div className="loading-spinner"></div>
          <span>Detaylar yükleniyor...</span>
        </div>
      </div>
    );
  }

  if (!conversation) {
    return (
      <div className="chat-area chat-area--empty">
        <div className="chat-area__empty-state">
          <FiEdit3 size={40} />
          <p>Bir konuşma seçin</p>
        </div>
      </div>
    );
  }

  const formatTime = (dateStr) => {
    try {
      return new Date(dateStr).toLocaleTimeString('tr-TR', {
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      return '';
    }
  };

  const getSenderColor = (senderType) => {
    switch (senderType) {
      case 'ai': return '#3B82F6';
      case 'staff': return '#F59E0B';
      default: return null;
    }
  };

  const patientName = conversation ? (tempPatientNames[conversation.patientId] || conversation.patientName) : '';
  const isUnknown = conversation ? (patientName === conversation.patientId || patientName === 'Bilinmeyen Hasta' || patientName === 'Unknown') : false;

  const handleSaveContact = async () => {
    if(newName.trim() && conversation) {
      dispatch(addTempPatientName({ patientId: conversation.patientId, name: newName.trim() }));
      try {
        await updatePatientName({ phone: conversation.patientId, name: newName.trim() }).unwrap();
      } catch (e) {
        console.error("Failed to update patient name in backend:", e);
      }
      setIsEditingName(false);
    }
  };

  return (
    <div className="chat-area">
      {/* Scrollable Content */}
      <div className="chat-area__content">
        <div className="chat-area__header-info" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem', paddingBottom: '1rem', borderBottom: '1px solid var(--color-gray-200)' }}>
          <div>
            {isEditingName ? (
              <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                <span style={{ fontSize: '14px', fontWeight: 'bold', color: 'var(--color-gray-700)' }}>{conversation.patientId}</span>
                <input 
                  autoFocus
                  type="text" 
                  value={newName} 
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="Kişi adı girin"
                  style={{ padding: '6px 12px', borderRadius: '4px', border: '1px solid #ccc' }}
                  onKeyDown={(e) => { if (e.key === 'Enter') handleSaveContact() }}
                />
                <Button size="sm" variant="primary" onClick={handleSaveContact} style={{ backgroundColor: '#16a34a', color: 'white', border: 'none' }}>Kaydet</Button>
                <Button size="sm" variant="outline" onClick={() => setIsEditingName(false)}>İptal</Button>
              </div>
            ) : (
              <div style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
                <h2 style={{ fontSize: 'var(--font-size-xl)', color: 'var(--color-gray-900)', margin: 0 }}>
                  {patientName}
                </h2>
                <Button 
                  size="sm" 
                  variant="outline" 
                  onClick={() => { setIsEditingName(true); setNewName(isUnknown ? '' : patientName); }}
                  style={isUnknown ? { backgroundColor: '#16a34a', color: 'white', border: 'none' } : {}}
                >
                  {isUnknown ? 'Kişiyi Kaydet' : 'İsmi Düzenle'}
                </Button>
              </div>
            )}
          </div>
        </div>

        {/* AI SUMMARY & STATUS CARD */}
        <div className="chat-area__summary-card">
          <div className="summary-header">
            <h3>AI Analizi & Hasta Durumu</h3>
          </div>
          <div className="summary-content">
            <div className="summary-item">
              <span className="summary-label">Aksiyon / Yönlendirme:</span>
              <span className="summary-value badge-status">{conversation.status?.expectedAction || 'Değerlendiriliyor...'}</span>
            </div>
            <div className="summary-item">
              <span className="summary-label">Konuşma Özeti:</span>
              <span className="summary-value text-summary">
                {isSummaryLoading ? 'Analiz bekleniyor...' : (summaryData?.ozet || 'Özet bulunamadı.')}
              </span>
            </div>
            <div className="summary-item" style={{ marginTop: '8px' }}>
              <span className="summary-label">Niyet:</span>
              <span className="summary-value" style={{ fontWeight: 500 }}>
                {isSummaryLoading ? '...' : (summaryData?.niyet || '-')}
              </span>
            </div>
            <div className="summary-item" style={{ marginTop: '8px' }}>
              <span className="summary-label">Risk Durumu:</span>
              <span className={`summary-value ${summaryData?.risk === 'Yüksek' ? 'text-danger' : ''}`} style={{ fontWeight: 500 }}>
                {isSummaryLoading ? '...' : (summaryData?.risk || '-')}
              </span>
            </div>
          </div>
        </div>

        {/* Konuşma Geçmişi */}
        <section className="chat-area__history">
          <h3 className="chat-area__section-title">Konuşma Geçmişi</h3>
          <div className="chat-area__messages">
            {[...(conversation.messages || []), ...localMessages].map((msg) => {
              const isStaffSent = msg.senderType === 'patient' && sentMessages.includes(msg.content);
              const senderType = isStaffSent ? 'staff' : msg.senderType;
              const sender = isStaffSent ? 'Admin' : msg.sender;

              return (
                <div
                  key={msg.id}
                  className={`chat-message chat-message--${senderType}`}
                >
                  <div className="chat-message__header">
                    <div className="chat-message__sender-info">
                      {senderType !== 'patient' && (
                        <Avatar name={sender} size="xs" />
                      )}
                      <span className="chat-message__sender"
                        style={getSenderColor(senderType) ? { color: getSenderColor(senderType) } : {}}
                      >
                        {senderType === 'patient' ? (isUnknown ? conversation.patientId : patientName) : sender}
                      </span>
                      {senderType === 'patient' && isUnknown && (
                        <button 
                           onClick={() => {
                             setIsEditingName(true);
                             setNewName('');
                           }}
                           style={{ fontSize: '12px', color: '#3B82F6', background: 'none', border: 'none', cursor: 'pointer', textDecoration: 'underline', padding: 0, marginLeft: '8px' }}
                        >
                          Kişiyi Kaydet
                        </button>
                      )}
                      <ChannelIcon channel={msg.channel} showLabel />
                    </div>
                    <span className="chat-message__time">
                      {formatTime(msg.time)}
                    </span>
                  </div>
                  <div className="chat-message__content">
                    {senderType !== 'patient' && (
                      <span className="chat-message__dot" style={{ color: getSenderColor(senderType) || 'var(--color-gray-400)' }}>★</span>
                    )}
                    <div className="chat-message__body">
                      {msg.content && <p>{msg.content}</p>}
                      {msg.attachments && msg.attachments.length > 0 && (
                        <div className="chat-message__attachments">
                          {msg.attachments.map((att) => (
                            <div key={att.id} className="chat-message__attachment">
                              {att.type.startsWith('image/') ? (
                                <a href={att.dataUrl} target="_blank" rel="noopener noreferrer">
                                  <img
                                    src={att.dataUrl}
                                    alt={att.name}
                                    className="chat-message__attachment-img"
                                  />
                                </a>
                              ) : (
                                <a
                                  href={att.dataUrl}
                                  download={att.name}
                                  className="chat-message__attachment-file"
                                >
                                  <FiFileText size={18} />
                                  <span className="chat-message__attachment-name">{att.name}</span>
                                  <FiDownload size={14} className="chat-message__attachment-dl" />
                                </a>
                              )}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>
      {/* Action Buttons */}
      <div className="chat-area__actions">
        <Button variant="primary" size="sm" id="btn-reply">
          Hastaya Yanıt Ver
        </Button>
        <Button
          variant="outline"
          size="sm"
          icon={<FiUserPlus />}
          onClick={() => dispatch(openModal('redirectDoctor'))}
          id="btn-assign-doctor"
        >
          Doktor Ata
        </Button>
        <Button
          variant="outline"
          size="sm"
          icon={<FiEdit3 />}
          onClick={() => dispatch(openModal('addNote'))}
          id="btn-add-note"
        >
          Not Ekle
        </Button>
        <Button 
          size="sm" 
          icon={<FiCheck />} 
          onClick={() => dispatch(openModal('closeSessionNote'))} 
          style={{ backgroundColor: '#16a34a', color: 'white', border: 'none', marginLeft: 'auto' }}
        >
          Sohbeti Bitir
        </Button>
      </div>



      {/* Reply Input */}
      <form className="chat-area__reply" onSubmit={handleSubmit(onSubmit)}>
        <input
          type="file"
          ref={imageInputRef}
          onChange={handleImageUpload}
          accept="image/*"
          style={{ display: 'none' }}
        />
        <Button
          type="button"
          variant="outline"
          size="md"
          icon={<FiImage />}
          onClick={() => imageInputRef.current?.click()}
          disabled={isUploadingImage}
          title="Görsel / Röntgen Yükle"
        >
          {isUploadingImage ? '...' : ''}
        </Button>
        <textarea
          className="chat-area__reply-input"
          placeholder="Hastaya yanıt yazın... (Alt satıra geçmek için Shift+Enter)"
          rows={2}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              handleSubmit(onSubmit)();
            }
          }}
          {...register('message', { required: true })}
          id="reply-input"
          style={{ resize: 'none', fontFamily: 'inherit' }}
        />
        <Button type="submit" variant="primary" size="md" id="btn-send">
          Gönder
        </Button>
      </form>


    </div>
  );
}
