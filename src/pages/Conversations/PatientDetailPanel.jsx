import { useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import {
  useGetPatientByIdQuery,
  useGetInternalNotesQuery,
  useCreateInternalNoteMutation,
  useDeleteInternalNoteMutation,
} from '../../store/api/apiSlice';
import { openModal } from '../../store/slices/uiSlice';
import { FiEdit2, FiPlusCircle, FiUser, FiTrash2, FiSend } from 'react-icons/fi';
import { FaTooth } from 'react-icons/fa';
import Avatar from '../../components/common/Avatar';
import './PatientDetailPanel.css';

export default function PatientDetailPanel({ patientId, conversation }) {
  const dispatch = useDispatch();
  const tempNotes = useSelector((state) => state.ui.tempDoctorNotes || {});
  const tempNote = conversation ? tempNotes[conversation.id] : null;

  const tempDoctors = useSelector((state) => state.ui.tempAssignedDoctors || {});
  const tempDoctor = conversation ? tempDoctors[conversation.id] : null;

  const tempPatientNames = useSelector((state) => state.ui.tempPatientNames || {});

  const tempTreatments = useSelector((state) => state.ui.tempTreatments || {});
  const currentTempTreatment = conversation ? tempTreatments[conversation.id] : null;

  const { data: patient, isLoading } = useGetPatientByIdQuery(patientId, {
    skip: !patientId,
  });

  const { data: internalNotes, refetch: refetchInternalNotes } = useGetInternalNotesQuery(
    conversation?.id,
    { skip: !conversation?.id }
  );
  const [createNote, { isLoading: isCreatingNote }] = useCreateInternalNoteMutation();
  const [deleteNote] = useDeleteInternalNoteMutation();
  const [newNote, setNewNote] = useState('');

  const [activeTab, setActiveTab] = useState('Özet');

  const handleAddNote = async (e) => {
    e.preventDefault();
    if (!newNote.trim() || !conversation?.id) return;
    try {
      await createNote({ conversationId: conversation.id, content: newNote.trim() }).unwrap();
      setNewNote('');
      refetchInternalNotes();
    } catch (err) {
      console.error('İç not eklenemedi:', err);
    }
  };

  const handleDeleteInternalNote = async (noteId) => {
    try {
      await deleteNote({ conversationId: conversation.id, noteId }).unwrap();
      refetchInternalNotes();
    } catch (err) {
      console.error('İç not silinemedi:', err);
    }
  };

  if (!patientId || isLoading) {
    return (
      <div className="patient-panel">
        <div className="patient-panel__empty">
          {isLoading ? 'Yükleniyor...' : 'Hasta bilgisi yok'}
        </div>
      </div>
    );
  }

  if (!patient) return null;

  const savedName = tempPatientNames[patientId];
  const patientName = savedName || (patient.name !== patient.phone ? patient.name : (conversation?.patientName || patient.name));
  const patientPhone = patient.phone || '+90 531 123 45 67';
  const displayNote = tempNote || conversation?.lastDoctorNote || patient?.lastDoctorNote;
  const displayDoctor = tempDoctor || conversation?.assignedDoctor || patient?.doctor || 'Doktor Atanmadı';
  const displayTreatment = currentTempTreatment || patient.treatmentTags?.[0] || 'Belirtilmemiş';

  return (
    <div className="patient-panel">
      {/* Header & Tabs */}
      <div className="patient-panel__header-section">
        <h2 className="patient-panel__main-title">Hasta Bilgisi</h2>
        <div className="patient-panel__tabs">
          <button 
            className={`patient-panel__tab ${activeTab === 'Özet' ? 'active' : ''}`}
            onClick={() => setActiveTab('Özet')}
          >
            Özet
          </button>
          <button 
            className={`patient-panel__tab ${activeTab === 'Notlar' ? 'active' : ''}`}
            onClick={() => setActiveTab('Notlar')}
          >
            Notlar
          </button>
          <button 
            className={`patient-panel__tab ${activeTab === 'Ekler' ? 'active' : ''}`}
            onClick={() => setActiveTab('Ekler')}
          >
            Ekler
          </button>
        </div>
      </div>

      <div className="patient-panel__scroll">
        {activeTab === 'Özet' && (
          <>
            {/* Profile */}
            <div className="patient-panel__profile">
              <Avatar name={patientName} size="lg" />
              <div className="patient-panel__profile-info">
                <h3 className="patient-panel__name">{patientName}</h3>
                <span className="patient-panel__phone">{patientPhone}</span>
              </div>
            </div>



            {/* İlgili İşlemler */}
            <div className="patient-panel__section">
              <h4 className="patient-panel__section-title">İlgili İşlemler</h4>
              <div className="patient-panel__row">
                <FaTooth className="patient-panel__icon-dark" />
                <span className="patient-panel__text">{displayTreatment}</span>
              </div>
            </div>

            {/* Atanan Doktor */}
            <div className="patient-panel__section">
              <h4 className="patient-panel__section-title">Atanan Doktor</h4>
              <div className="patient-panel__row" onClick={() => dispatch(openModal('redirectDoctor'))} style={{ cursor: 'pointer' }}>
                <FiUser className="patient-panel__icon-dark" />
                <span className="patient-panel__text">{displayDoctor}</span>
                <FiEdit2 className="patient-panel__icon-edit" />
              </div>
            </div>

            {/* Aksiyon Sahibi */}
            <div className="patient-panel__section">
              <h4 className="patient-panel__section-title">Aksiyon Sahibi</h4>
              <div className="patient-panel__row">
                <span className="patient-panel__text">{patient.doctorAssistant || 'Gözde Koca'}</span>
                <FiEdit2 className="patient-panel__icon-edit" />
              </div>
            </div>

            {/* Mevcut Durum */}
            <div className="patient-panel__section">
              <h4 className="patient-panel__section-title">Mevcut Durum</h4>
              <span className="patient-panel__status-text patient-panel__status-text--orange">
                 {conversation?.status?.expectedAction || 'Randevu alındı'}
              </span>
            </div>

            {/* Takip Tarihi */}
            <div className="patient-panel__section">
              <h4 className="patient-panel__section-title">Takip Tarihi</h4>
              <div className="patient-panel__row">
                <span className="patient-panel__text-light">Yeni oluştur</span>
                <FiPlusCircle className="patient-panel__icon-blue" />
              </div>
            </div>


            {/* Support Box */}
            <div className="patient-panel__support">
              <h4 className="patient-panel__support-title">Desteğe mi ihtiyacınız var?</h4>
              <p className="patient-panel__support-desc">Ekibimizle hızlıca iletişime geçin.</p>
              <button className="patient-panel__support-btn">Destek Talebi Oluştur</button>
            </div>
          </>
        )}

        {activeTab === 'Notlar' && (
          <div className="patient-panel__section" style={{ padding: '0 24px', flex: 1, display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <form onSubmit={handleAddNote} style={{ display: 'flex', gap: '8px' }}>
              <input
                type="text"
                value={newNote}
                onChange={(e) => setNewNote(e.target.value)}
                placeholder="İç not yazın..."
                style={{ flex: 1, padding: '8px 12px', borderRadius: '6px', border: '1px solid #ddd', fontSize: '13px' }}
              />
              <button
                type="submit"
                disabled={isCreatingNote || !newNote.trim()}
                style={{
                  background: 'var(--color-primary)',
                  color: 'white',
                  border: 'none',
                  borderRadius: '6px',
                  padding: '8px 12px',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                }}
              >
                <FiSend size={14} />
              </button>
            </form>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', overflowY: 'auto', maxHeight: '350px' }}>
              {Array.isArray(internalNotes) && internalNotes.length > 0 ? (
                internalNotes.map((note) => (
                  <div key={note.id} className="patient-panel__note-message" style={{ position: 'relative' }}>
                    <div className="patient-panel__note-header">
                      <span className="patient-panel__note-sender">{note.author_name || 'Personel'}</span>
                      <span className="patient-panel__note-time">
                        {note.created_at ? new Date(note.created_at).toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' }) : ''}
                      </span>
                    </div>
                    <div className="patient-panel__note-bubble" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span>{note.content}</span>
                      <button
                        onClick={() => handleDeleteInternalNote(note.id)}
                        style={{ background: 'transparent', border: 'none', color: '#999', cursor: 'pointer', padding: '2px' }}
                        title="Notu Sil"
                      >
                        <FiTrash2 size={13} />
                      </button>
                    </div>
                  </div>
                ))
              ) : displayNote ? (
                <div className="patient-panel__note-message">
                  <div className="patient-panel__note-header">
                    <span className="patient-panel__note-sender">Doktor Notu</span>
                  </div>
                  <div className="patient-panel__note-bubble">{displayNote}</div>
                </div>
              ) : (
                <div className="patient-panel__empty" style={{ margin: 'auto' }}>Henüz bir not eklenmemiş.</div>
              )}
            </div>
          </div>
        )}

        {activeTab === 'Ekler' && (
          <div className="patient-panel__empty">Henüz ek bulunmuyor.</div>
        )}
      </div>
      
      {/* Footer */}
      <div className="patient-panel__footer">
        © 2024 Dental Clinic - Tüm hakları saklıdır
      </div>
    </div>
  );
}
