import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useDispatch } from 'react-redux';
import { useGetSessionsQuery, useAddDoctorNoteMutation } from '../../store/api/apiSlice';
import { setSelectedConversation } from '../../store/slices/uiSlice';
import Button from '../../components/common/Button';
import { FiClock, FiCheck, FiMessageSquare, FiCheckCircle, FiUserCheck } from 'react-icons/fi';
import './DoctorWaitingPage.css';

export default function DoctorWaitingPage() {
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const { data: sessions, isLoading, refetch } = useGetSessionsQuery();
  const [addDoctorNote, { isLoading: isSubmittingNote }] = useAddDoctorNoteMutation();
  const [noteInputs, setNoteInputs] = useState({});
  const [dismissedSessions, setDismissedSessions] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('dental_dismissed_doctor_sessions') || '["f1294e34-f026-4786-8d84-105dd4cf14bd"]');
    } catch {
      return ['f1294e34-f026-4786-8d84-105dd4cf14bd'];
    }
  });

  // Filter sessions that actively require doctor review
  const waitingSessions = (sessions || []).filter((s) => {
    if (dismissedSessions.includes(s.session_id)) return false;
    if (s.state === 'closed' || s.state === 'booked') return false;
    return (
      s.state === 'waiting_for_doc_review' ||
      s.current_state === 'waiting_for_doc_review'
    );
  });

  const handleDismiss = (sessionId) => {
    const updated = [...dismissedSessions, sessionId];
    setDismissedSessions(updated);
    try {
      localStorage.setItem('dental_dismissed_doctor_sessions', JSON.stringify(updated));
    } catch {}
  };

  const handleGoToChat = (sessionId) => {
    dispatch(setSelectedConversation(sessionId));
    navigate('/konusmalar');
  };

  const handleNoteChange = (sessionId, text) => {
    setNoteInputs((prev) => ({ ...prev, [sessionId]: text }));
  };

  const handleSaveNote = async (sessionId) => {
    const note = (noteInputs[sessionId] || '').trim();
    if (!note) return;
    try {
      await addDoctorNote({ sessionId, note }).unwrap();
      setNoteInputs((prev) => ({ ...prev, [sessionId]: '' }));
      refetch();
    } catch (err) {
      console.error('Doktor notu kaydedilemedi:', err);
    }
  };

  if (isLoading) {
    return (
      <div className="doctor-waiting-page">
        <div className="doctor-waiting-empty">
          <div className="loading-spinner"></div>
          <span>Doktor bekleyen kayıtlar yükleniyor...</span>
        </div>
      </div>
    );
  }

  return (
    <div className="doctor-waiting-page">
      <div className="doctor-waiting-page__header">
        <div>
          <h1 className="doctor-waiting-page__title">Doktor Bekleyen Kayıtlar</h1>
          <p className="doctor-waiting-page__subtitle">
            Hekim değerlendirmesi veya tıbbi onay bekleyen hastalar ({waitingSessions.length})
          </p>
        </div>
        <Button variant="outline" size="sm" icon={<FiClock />} onClick={() => refetch()}>
          Yenile
        </Button>
      </div>

      {waitingSessions.length === 0 ? (
        <div className="doctor-waiting-empty">
          <FiCheckCircle size={48} color="var(--color-success)" />
          <h2>Bekleyen Kayıt Yok</h2>
          <p>Şu anda hekim değerlendirmesi bekleyen hasta bulunmamaktadır.</p>
        </div>
      ) : (
        <div className="doctor-waiting-page__grid">
          {waitingSessions.map((session) => {
            const urgencyClass =
              session.clinical_urgency === 'HIGH'
                ? 'doctor-card__urgency--high'
                : session.clinical_urgency === 'MEDIUM'
                ? 'doctor-card__urgency--medium'
                : 'doctor-card__urgency--normal';

            return (
              <div className="doctor-card" key={session.session_id}>
                <div className="doctor-card__header">
                  <div>
                    <div className="doctor-card__patient">{session.phone || 'Bilinmeyen Hasta'}</div>
                    <div style={{ fontSize: '12px', color: 'var(--color-gray-500)', marginTop: '2px' }}>
                      Kategori: <strong>{session.category || 'Belirtilmedi'}</strong>
                    </div>
                  </div>
                  <span className={`doctor-card__urgency ${urgencyClass}`}>
                    {session.clinical_urgency ? `${session.clinical_urgency} ACİLİYET` : 'DEĞERLENDİRME'}
                  </span>
                </div>

                <div className="doctor-card__body">
                  <strong>İstenen İnceleme / Sebep:</strong>
                  <p style={{ margin: '4px 0 0 0' }}>
                    {session.route_reason || session.state_transition_reason || 'Klinik değerlendirme talep edildi.'}
                  </p>
                  {session.doctor_note && (
                    <div style={{ marginTop: '8px', padding: '6px', background: '#FEF3C7', borderRadius: '4px', fontSize: '12px' }}>
                      <strong>Mevcut Not:</strong> {session.doctor_note}
                    </div>
                  )}
                </div>

                <div className="doctor-card__note-form">
                  <input
                    type="text"
                    className="doctor-card__note-input"
                    placeholder="Doktor görüşü / teşhis notu yazın..."
                    value={noteInputs[session.session_id] || ''}
                    onChange={(e) => handleNoteChange(session.session_id, e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') handleSaveNote(session.session_id);
                    }}
                  />
                  <Button
                    size="sm"
                    variant="primary"
                    disabled={isSubmittingNote || !noteInputs[session.session_id]?.trim()}
                    onClick={() => handleSaveNote(session.session_id)}
                  >
                    <FiCheck /> Yanıtla
                  </Button>
                </div>

                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '4px' }}>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => handleDismiss(session.session_id)}
                  >
                    Kaldır
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    icon={<FiMessageSquare />}
                    onClick={() => handleGoToChat(session.session_id)}
                  >
                    Konuşmayı İncele
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
