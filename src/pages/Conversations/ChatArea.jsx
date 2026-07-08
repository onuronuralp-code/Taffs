import { useState, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { useDispatch, useSelector } from 'react-redux';
import { useSendMessageMutation } from '../../store/api/apiSlice';
import { openModal, addSentMessage } from '../../store/slices/uiSlice';
import { FiSend, FiUserPlus, FiRefreshCw, FiEdit3, FiCalendar } from 'react-icons/fi';
import Avatar from '../../components/common/Avatar';
import ChannelIcon from '../../components/common/ChannelIcon';
import Button from '../../components/common/Button';
import './ChatArea.css';

export default function ChatArea({ conversation, isLoading }) {
  const dispatch = useDispatch();
  const sentMessages = useSelector((state) => state.ui.sentMessages);
  const [sendMessage] = useSendMessageMutation();
  const { register, handleSubmit, reset, setValue } = useForm();

  const [localMessages, setLocalMessages] = useState([]);
  const [patientMsg, setPatientMsg] = useState('');
  const [aiTyping, setAiTyping] = useState(false);

  useEffect(() => {
    setLocalMessages([]);
  }, [conversation?.messages]);

  const generateAiResponse = (patientMessage) => {
    const msg = patientMessage.toLowerCase();

    if (msg.includes('randevu') || msg.includes('appointment')) {
      return 'Merhaba! Randevu oluşturmak için uygun gün ve saat tercihinizi belirtir misiniz? Hafta içi 09:00-18:00, Cumartesi 10:00-14:00 saatleri arasında hizmet vermekteyiz.';
    }
    if (msg.includes('fiyat') || msg.includes('ücret') || msg.includes('maliyet') || msg.includes('price')) {
      return 'Tedavi fiyatlarımız yapılacak işleme göre değişiklik göstermektedir. Size en doğru bilgiyi verebilmemiz için ücretsiz muayene randevusu oluşturmamızı ister misiniz?';
    }
    if (msg.includes('ağrı') || msg.includes('acı') || msg.includes('sızı') || msg.includes('pain')) {
      return 'Geçmiş olsun! Ağrınızın yeri ve ne zamandır devam ettiği hakkında bilgi verir misiniz? Acil durumda 0212 XXX XX XX numaramızdan bize ulaşabilirsiniz.';
    }
    if (msg.includes('diş') && (msg.includes('çek') || msg.includes('kır') || msg.includes('dol'))) {
      return 'Bu tür işlemler için detaylı muayene gereklidir. En yakın zamana bir randevu ayarlayalım, doktorumuz durumu değerlendirecektir.';
    }
    if (msg.includes('beyazlatma') || msg.includes('whitening')) {
      return 'Diş beyazlatma işlemimiz yaklaşık 1 saat sürmektedir. Ofis tipi ve ev tipi seçeneklerimiz mevcuttur. Detaylı bilgi için randevu oluşturabilir miyim?';
    }
    if (msg.includes('iptal') || msg.includes('cancel')) {
      return 'Randevunuzu iptal etmek istediğinizi anlıyorum. Hangi tarihteki randevunuzu iptal etmemi istersiniz?';
    }
    if (msg.includes('teşekkür') || msg.includes('sağol') || msg.includes('thank')) {
      return 'Rica ederim! Başka bir sorunuz olursa her zaman yazabilirsiniz. Sağlıklı günler dileriz! 😊';
    }
    if (msg.includes('merhaba') || msg.includes('selam') || msg.includes('hello') || msg.includes('hi')) {
      return 'Merhaba! Dental Kliniğimize hoş geldiniz. Size nasıl yardımcı olabilirim?';
    }
    return 'Mesajınız alındı. En kısa sürede size yardımcı olacağız. Acil bir durumunuz varsa lütfen 0212 XXX XX XX numaramızı arayınız.';
  };

  const handlePatientSend = (e) => {
    e.preventDefault();
    if (!patientMsg.trim()) return;
    const text = patientMsg;
    setLocalMessages(prev => [
      ...prev,
      {
        id: 'patient-' + Date.now(),
        sender: conversation?.patientName || 'Hasta',
        senderType: 'patient',
        channel: conversation?.channel || 'whatsapp',
        content: text,
        time: new Date().toISOString()
      }
    ]);
    setPatientMsg('');

    // AI auto-reply after a short delay
    setAiTyping(true);
    setTimeout(() => {
      const aiReply = generateAiResponse(text);
      setLocalMessages(prev => [
        ...prev,
        {
          id: 'ai-' + Date.now(),
          sender: 'AI Asistan',
          senderType: 'ai',
          channel: 'web',
          content: aiReply,
          time: new Date().toISOString()
        }
      ]);
      setAiTyping(false);
    }, 1200 + Math.random() * 800);
  };

  const onSubmit = async (data) => {
    if (!data.message.trim()) return;
    
    const msgText = data.message;
    reset();
    
    // Add message locally only — no API call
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

  return (
    <div className="chat-area">
      {/* Scrollable Content */}
      <div className="chat-area__content">
        <div className="chat-area__header-info" style={{ marginBottom: '1rem', paddingBottom: '1rem', borderBottom: '1px solid var(--color-gray-200)' }}>
           <h2 style={{ fontSize: 'var(--font-size-xl)', color: 'var(--color-gray-900)', margin: 0 }}>{conversation.patientName}</h2>
        </div>

        {/* Son Durum */}
        <section className="chat-area__status">
          <h3 className="chat-area__section-title">Son Durum</h3>
          <div className="chat-area__status-body">
            <p>
              <strong>Son Hasta Mesajı:</strong> {conversation.status.lastPatientMessage}
            </p>
            <p>
              <strong>AI Özeti:</strong> {conversation.status.aiSummary}
            </p>
            <p>
              <strong>Beklenen Aksiyon:</strong> {conversation.status.expectedAction}
            </p>
          </div>
        </section>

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
                        {sender}
                      </span>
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
                    <p>{msg.content}</p>
                  </div>
                </div>
              );
            })}
          </div>
          {aiTyping && (
            <div className="chat-message chat-message--ai ai-typing-indicator">
              <div className="chat-message__header">
                <div className="chat-message__sender-info">
                  <Avatar name="AI Asistan" size="xs" />
                  <span className="chat-message__sender" style={{ color: '#3B82F6' }}>AI Asistan</span>
                </div>
              </div>
              <div className="chat-message__content">
                <span className="chat-message__dot" style={{ color: '#3B82F6' }}>★</span>
                <p className="typing-dots">yazıyor<span>.</span><span>.</span><span>.</span></p>
              </div>
            </div>
          )}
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
          Doktor Notu Ekle
        </Button>
      </div>

      {/* Quick Replies */}
      <div className="chat-area__quick-replies">
        <span className="quick-replies-label">Hızlı Yanıtlar:</span>
        <button 
          type="button" 
          className="quick-reply-btn" 
          onClick={() => setValue('message', "Randevunuz yarın saat 14:00'tedir. Lütfen 15 dakika erken geliniz.", { shouldValidate: true, shouldDirty: true })}
        >
          Randevu Hatırlatma
        </button>
        <button 
          type="button" 
          className="quick-reply-btn"
          onClick={() => setValue('message', 'Tedavi fiyatlarımız yapılacak işleme göre değişiklik göstermektedir. Ücretsiz muayene randevusu oluşturmak ister misiniz?', { shouldValidate: true, shouldDirty: true })}
        >
          Fiyat Bilgisi
        </button>
        <button 
          type="button" 
          className="quick-reply-btn"
          onClick={() => setValue('message', 'Tedaviniz sonrası hafif sızı normaldir. Ağrınız devam ederse kliniğimize ulaşabilirsiniz.', { shouldValidate: true, shouldDirty: true })}
        >
          Tedavi Sonrası Bilgi
        </button>
      </div>

      {/* Reply Input */}
      <form className="chat-area__reply" onSubmit={handleSubmit(onSubmit)}>
        <input
          type="text"
          className="chat-area__reply-input"
          placeholder="Hastaya yanıt yazın..."
          {...register('message', { required: true })}
          id="reply-input"
        />
        <Button type="submit" variant="primary" size="md" id="btn-send">
          Gönder
        </Button>
      </form>

      {/* Patient Mock Input */}
      <form className="chat-area__patient-mock" onSubmit={handlePatientSend}>
        <div className="patient-mock__label">🧪 Hasta Simülasyonu</div>
        <div className="patient-mock__row">
          <input
            type="text"
            className="patient-mock__input"
            placeholder="Hasta olarak mesaj yaz..."
            value={patientMsg}
            onChange={(e) => setPatientMsg(e.target.value)}
            id="patient-mock-input"
          />
          <Button type="submit" variant="outline" size="sm" id="btn-patient-send">
            Gönder
          </Button>
        </div>
      </form>

    </div>
  );
}
