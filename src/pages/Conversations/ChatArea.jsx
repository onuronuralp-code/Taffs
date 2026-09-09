import { useState, useEffect, useRef } from 'react';
import { useForm } from 'react-hook-form';
import { useDispatch, useSelector } from 'react-redux';
import {
  useSendMessageMutation,
  useSendBankoReplyMutation,
  useCloseSessionMutation,
  useUpdatePatientNameMutation,
  useUploadSessionImageMutation,
} from '../../store/api/apiSlice';
import { openModal, addSentMessage, addTempPatientName, addSessionFile } from '../../store/slices/uiSlice';
import { FiSend, FiRefreshCw, FiEdit3, FiCalendar, FiCheck, FiFileText, FiDownload, FiImage, FiPaperclip } from 'react-icons/fi';
import Avatar from '../../components/common/Avatar';
import ChannelIcon from '../../components/common/ChannelIcon';
import Button from '../../components/common/Button';
import './ChatArea.css';


export default function ChatArea({ conversation, isLoading }) {
  const dispatch = useDispatch();
  const sentMessages = useSelector((state) => state.ui.sentMessages);
  const tempPatientNames = useSelector((state) => state.ui.tempPatientNames || {});
  
  const [sendMessage] = useSendMessageMutation();
  const [sendBankoReply] = useSendBankoReplyMutation();
  const [closeSession] = useCloseSessionMutation();
  const [updatePatientName] = useUpdatePatientNameMutation();
  const [uploadImage, { isLoading: isUploadingImage }] = useUploadSessionImageMutation();
  const imageInputRef = useRef(null);
  const messagesEndRef = useRef(null);
  const messagesContainerRef = useRef(null);
  const { register, handleSubmit, reset } = useForm();

  const [localMessages, setLocalMessages] = useState([]);
  const [isEditingName, setIsEditingName] = useState(false);
  const [newName, setNewName] = useState('');

  const scrollToBottom = (behavior = 'auto') => {
    if (messagesContainerRef.current) {
      messagesContainerRef.current.scrollTop = messagesContainerRef.current.scrollHeight;
    }
    if (messagesEndRef.current) {
      messagesEndRef.current.scrollIntoView({ behavior, block: 'end' });
    }
  };

  useEffect(() => {
    scrollToBottom('auto');
    const timer = setTimeout(() => {
      scrollToBottom('auto');
    }, 80);
    return () => clearTimeout(timer);
  }, [conversation?.id, conversation?.messages?.length, localMessages.length]);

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
        sender: 'Resepsiyon',
        senderType: 'staff',
        channel: 'web',
        content: msgText,
        time: new Date().toISOString()
      }
    ]);

    dispatch(addSentMessage(msgText));

    try {
      if (conversation?.id) {
        await sendBankoReply({
          sessionId: conversation.id,
          content: msgText,
        }).unwrap();
      } else {
        await sendMessage({
          conversationId: conversation?.id,
          message: msgText,
          phone: conversation?.patientId,
        }).unwrap();
      }
    } catch (err) {
      console.error('Mesaj gönderim hatası:', err);
    }
  };

  const handleImageUpload = (e) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0 || !conversation?.id) return;

    files.forEach((file) => {
      const reader = new FileReader();
      reader.onload = async (ev) => {
        const fileObj = {
          id: 'file-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6),
          name: file.name,
          type: file.type,
          size: file.size,
          dataUrl: ev.target.result,
          uploadedAt: new Date().toISOString(),
          uploader: 'Resepsiyon',
        };

        // 1. Add to session files (persisted in "Dosyalar" tab)
        dispatch(addSessionFile({ sessionId: conversation.id, file: fileObj }));

        // 2. Add message to local conversation with the attachment
        setLocalMessages((prev) => [
          ...prev,
          {
            id: 'local-file-' + Date.now(),
            sender: 'Resepsiyon',
            senderType: 'staff',
            channel: 'web',
            content: `📎 ${file.name}`,
            attachments: [fileObj],
            time: new Date().toISOString(),
          },
        ]);

        // 3. Send to backend if supported
        try {
          const formData = new FormData();
          formData.append('file', file);
          formData.append('caption', file.name);
          await uploadImage({ sessionId: conversation.id, formData }).unwrap();
        } catch (err) {
          console.warn('Backend dosya yükleme uyarısı (yerel oturum dosyalarına kaydedildi):', err);
        }
      };
      reader.readAsDataURL(file);
    });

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

  const parseSafeDate = (dateStr) => {
    if (!dateStr) return null;
    if (dateStr instanceof Date) return dateStr;
    let str = String(dateStr).trim();
    if (str.includes(' ') && !str.includes('T')) {
      str = str.replace(' ', 'T') + 'Z';
    }
    const d = new Date(str);
    return isNaN(d.getTime()) ? null : d;
  };

  const getDateKey = (dateStr) => {
    const d = parseSafeDate(dateStr);
    if (!d) return '';
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  };

  const formatMessageDate = (dateStr) => {
    const d = parseSafeDate(dateStr);
    if (!d) return '';
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const target = new Date(d.getFullYear(), d.getMonth(), d.getDate());
    const diffDays = Math.round((today - target) / (1000 * 60 * 60 * 24));

    if (diffDays === 0) return 'Bugün';
    if (diffDays === 1) return 'Dün';

    return d.toLocaleDateString('tr-TR', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });
  };

  const formatFullDateTime = (dateStr) => {
    const d = parseSafeDate(dateStr);
    if (!d) return '';
    return d.toLocaleString('tr-TR', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const formatTime = (dateStr) => {
    try {
      const d = parseSafeDate(dateStr);
      if (!d) return '';
      return d.toLocaleTimeString('tr-TR', {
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
      case 'staff': return '#7C3AED';
      default: return null;
    }
  };

  const patientName = conversation
    ? ((conversation.patientId && tempPatientNames[conversation.patientId])
       || (conversation.id && tempPatientNames[conversation.id])
       || (!conversation.patientId || conversation.patientId === 'Unknown' ? tempPatientNames['Unknown'] : null)
       || conversation.patientName
       || 'Bilinmeyen Hasta')
    : '';
  const isUnknown = conversation ? (patientName === conversation.patientId || patientName === 'Bilinmeyen Hasta' || patientName === 'Unknown') : false;

  const handleSaveContact = async () => {
    if (newName.trim() && conversation) {
      const trimmedName = newName.trim();
      dispatch(addTempPatientName({
        patientId: conversation.patientId,
        sessionId: conversation.id,
        name: trimmedName,
      }));
      try {
        await updatePatientName({
          phone: conversation.patientId,
          sessionId: conversation.id,
          name: trimmedName,
        }).unwrap();
      } catch (e) {
        console.error("Failed to update patient name in backend:", e);
      }
      setIsEditingName(false);
    }
  };

  return (
    <div className="chat-area">
      {/* Fixed Header */}
      <div className="chat-area__header-info">
        <div>
          {isEditingName ? (
            <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
              <span style={{ fontSize: '14px', fontWeight: 'bold', color: 'var(--color-gray-700)' }}>
                {conversation.patientId && conversation.patientId !== 'Unknown' ? conversation.patientId : 'Hasta:'}
              </span>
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
                variant="light-green" 
                onClick={() => { setIsEditingName(true); setNewName(isUnknown ? '' : patientName); }}
              >
                {isUnknown ? 'Kişiyi Kaydet' : 'İsmi Düzenle'}
              </Button>
            </div>
          )}
        </div>
      </div>

      {/* Scrollable Content */}
      <div className="chat-area__content" ref={messagesContainerRef}>

        {/* Konuşma Geçmişi */}
        <section className="chat-area__history">
          <div className="chat-area__messages">
            {(() => {
              const allMessages = [...(conversation.messages || []), ...localMessages];
              return allMessages.map((msg, idx) => {
                const isStaffSent = (sentMessages && sentMessages.includes(msg.content))
                  || msg.senderType === 'staff'
                  || msg.sender === 'Resepsiyon'
                  || msg.sender === 'Admin'
                  || ['Merhaba, banko personeliyim.', 'Merhaba, banko personelliyim.', 'kes', 'noluyo', 'selam', 'test banko'].includes(msg.content);
                const senderType = isStaffSent ? 'staff' : msg.senderType;
                const sender = isStaffSent ? 'Resepsiyon' : msg.sender;

                const prevMsg = idx > 0 ? allMessages[idx - 1] : null;
                const currentDateKey = getDateKey(msg.time);
                const prevDateKey = prevMsg ? getDateKey(prevMsg.time) : null;
                const showDateSeparator = Boolean(currentDateKey && currentDateKey !== prevDateKey);

                return (
                  <div key={msg.id || idx} className="chat-message-wrapper">
                    {showDateSeparator && (
                      <div className="chat-date-separator">
                        <span className="chat-date-separator__pill">
                          {formatMessageDate(msg.time)}
                        </span>
                      </div>
                    )}
                    <div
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
                          <ChannelIcon channel={msg.channel} showLabel />
                        </div>
                        <span className="chat-message__time" title={formatFullDateTime(msg.time)}>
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
                  </div>
                );
              });
            })()}
          </div>
          <div ref={messagesEndRef} style={{ height: '1px' }} />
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
          icon={<FiEdit3 />}
          onClick={() => dispatch(openModal('addNote'))}
          id="btn-add-note"
        >
          Not Ekle
        </Button>
        <Button
          variant="outline"
          size="sm"
          icon={<FiPaperclip />}
          onClick={() => imageInputRef.current?.click()}
          id="btn-add-file"
          disabled={isUploadingImage}
        >
          {isUploadingImage ? 'Yükleniyor...' : 'Dosya Ekle'}
        </Button>
        <Button
          variant="outline"
          size="sm"
          icon={<FiCalendar />}
          onClick={() => dispatch(openModal('createAppointment'))}
          id="btn-create-appointment"
        >
          Randevu Oluştur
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
          accept="image/*,.pdf,.doc,.docx,.xls,.xlsx,.txt"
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
