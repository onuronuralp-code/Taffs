import { useState, useRef } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import {
  useGetPatientByIdQuery,
  useGetInternalNotesQuery,
  useCreateInternalNoteMutation,
  useDeleteInternalNoteMutation,
  useGetConversationSummaryQuery,
} from '../../store/api/apiSlice';
import { openModal, addTempDoctorNote, addSessionFile, removeSessionFile } from '../../store/slices/uiSlice';
import { FiTrash2, FiSend, FiFileText, FiDownload, FiPlus, FiPaperclip } from 'react-icons/fi';
import Avatar from '../../components/common/Avatar';
import './PatientDetailPanel.css';


const STATE_CONFIG = {
  waiting_for_customer: {
    label: 'Hasta Yanıtı Bekleniyor',
    className: 'patient-panel__status-text--orange',
    tagClass: 'patient-panel__ai-tag--orange',
  },
  waiting_for_doc_review: {
    label: 'Doktor İncelemesi Bekleniyor',
    className: 'patient-panel__status-text--blue',
    tagClass: 'patient-panel__ai-tag--blue',
  },
  ready_for_banko_reply: {
    label: 'Banko Yanıtı Bekleniyor',
    className: 'patient-panel__status-text--purple',
    tagClass: 'patient-panel__ai-tag--purple',
  },
  queue: {
    label: 'Sırada / Havuzda',
    className: 'patient-panel__status-text--gray',
    tagClass: 'patient-panel__ai-tag--gray',
  },
  new: {
    label: 'Yeni Görüşme',
    className: 'patient-panel__status-text--green',
    tagClass: 'patient-panel__ai-tag--green',
  },
  risky: {
    label: 'Riskli Kayıt',
    className: 'patient-panel__status-text--red',
    tagClass: 'patient-panel__ai-tag--red',
  },
  booked: {
    label: 'Randevu Alındı',
    className: 'patient-panel__status-text--teal',
    tagClass: 'patient-panel__ai-tag--teal',
  },
  closed: {
    label: 'Görüşme Kapandı',
    className: 'patient-panel__status-text--gray',
    tagClass: 'patient-panel__ai-tag--gray',
  },
  converted: {
    label: 'Kazanıldı',
    className: 'patient-panel__status-text--green',
    tagClass: 'patient-panel__ai-tag--green',
  },
  lost: {
    label: 'Kaybedildi',
    className: 'patient-panel__status-text--red',
    tagClass: 'patient-panel__ai-tag--red',
  },
  open: {
    label: 'Açık Takip',
    className: 'patient-panel__status-text--blue',
    tagClass: 'patient-panel__ai-tag--blue',
  },
};

const getStatusDisplay = (state) => {
  if (!state) return { label: 'Hasta Yanıtı Bekleniyor', className: 'patient-panel__status-text--orange', tagClass: 'patient-panel__ai-tag--orange' };
  const normalized = String(state).toLowerCase().trim();
  if (STATE_CONFIG[normalized]) {
    return STATE_CONFIG[normalized];
  }
  return { label: state, className: 'patient-panel__status-text--orange', tagClass: 'patient-panel__ai-tag--orange' };
};

const getRiskTagConfig = (risk) => {
  const r = String(risk || '').toLowerCase();
  if (r.includes('yüksek') || r.includes('high') || r.includes('riskli')) {
    return { label: risk || 'Riskli', className: 'patient-panel__ai-tag--risk-high' };
  }
  if (r.includes('orta') || r.includes('medium')) {
    return { label: risk || 'Orta', className: 'patient-panel__ai-tag--risk-medium' };
  }
  return { label: risk || 'Düşük', className: 'patient-panel__ai-tag--risk-low' };
};

export default function PatientDetailPanel({ patientId, conversation, style }) {
  const dispatch = useDispatch();
  const currentUser = useSelector((state) => state.auth.user);
  const userRole = (currentUser?.role || '').toLowerCase();
  const isCurrentUserDoctor = userRole.includes('doctor') || userRole.includes('doktor') || userRole.includes('specialist');

  const tempNotes = useSelector((state) => state.ui.tempDoctorNotes || {});
  const tempNote = conversation ? tempNotes[conversation.id] : null;

  const tempPatientNames = useSelector((state) => state.ui.tempPatientNames || {});

  const { data: patient, isLoading } = useGetPatientByIdQuery(patientId, {
    skip: !patientId,
  });

  const { data: internalNotes, refetch: refetchInternalNotes } = useGetInternalNotesQuery(
    conversation?.id,
    { skip: !conversation?.id }
  );
  const { data: summaryData, isLoading: isSummaryLoading } = useGetConversationSummaryQuery(
    conversation?.id,
    { skip: !conversation?.id }
  );
  const [createNote, { isLoading: isCreatingNote }] = useCreateInternalNoteMutation();
  const [deleteNote] = useDeleteInternalNoteMutation();
  const [newNote, setNewNote] = useState('');
  const panelFileInputRef = useRef(null);

  const sessionFiles = useSelector((state) => state.ui.sessionFiles || {});
  const currentSessionFiles = conversation?.id ? (sessionFiles[conversation.id] || []) : [];

  const handlePanelFileUpload = (e) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0 || !conversation?.id) return;
    files.forEach(file => {
      const reader = new FileReader();
      reader.onload = (ev) => {
        const fileObj = {
          id: 'file-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6),
          name: file.name,
          type: file.type,
          size: file.size,
          dataUrl: ev.target.result,
          uploadedAt: new Date().toISOString(),
          uploader: 'Resepsiyon',
        };
        dispatch(addSessionFile({ sessionId: conversation.id, file: fileObj }));
      };
      reader.readAsDataURL(file);
    });
    if (panelFileInputRef.current) panelFileInputRef.current.value = '';
  };

  const [activeTab, setActiveTab] = useState(() => {
    try {
      const saved = localStorage.getItem('dental_patient_panel_tab');
      if (saved === 'Ekler') return 'Dosyalar';
      return saved || 'Notlar';
    } catch {
      return 'Notlar';
    }
  });

  const handleTabChange = (tab) => {
    setActiveTab(tab);
    try {
      localStorage.setItem('dental_patient_panel_tab', tab);
    } catch {}
  };

  const handleAddNote = async (e) => {
    e.preventDefault();
    if (!newNote.trim() || !conversation?.id) return;
    const noteContent = newNote.trim();
    const role = currentUser?.role || 'staff';
    dispatch(addTempDoctorNote({ sessionId: conversation.id, note: noteContent, role }));
    try {
      await createNote({ conversationId: conversation.id, content: noteContent }).unwrap();
      setNewNote('');
      refetchInternalNotes();
    } catch (err) {
      console.error('İç not eklenemedi:', err);
      setNewNote('');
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

  const handleClearDisplayNote = () => {
    if (conversation?.id) {
      dispatch(addTempDoctorNote({ sessionId: conversation.id, note: '', role: '' }));
    }
  };

  if (!conversation && !patient) {
    return (
      <div className="patient-panel">
        <div className="patient-panel__empty">
          {isLoading ? 'Yükleniyor...' : 'Hasta seçilmedi'}
        </div>
      </div>
    );
  }

  const effectivePatient = patient || {
    id: patientId || conversation?.patientId || 'Bilinmeyen',
    name: conversation?.patientName || 'Bilinmeyen Hasta',
    phone: (conversation?.patientId && conversation.patientId !== 'Unknown') ? conversation.patientId : (patientId || '+90 531 123 45 67'),
    email: '',
    age: 30,
    gender: 'Belirtilmemiş',
    type: 'potansiyel',
    status: 'mevcut',
    doctorAssistant: 'Gözde Koca',
    lastVisit: conversation?.lastMessageTime || '',
    notes: '',
  };

  const savedName = (patientId && tempPatientNames[patientId])
    || (conversation?.id && tempPatientNames[conversation.id])
    || (!patientId || patientId === 'Unknown' ? tempPatientNames['Unknown'] : null);
  const patientName = savedName || (effectivePatient.name !== effectivePatient.phone ? effectivePatient.name : (conversation?.patientName || effectivePatient.name));
  const patientPhone = effectivePatient.phone || conversation?.patientId || '+90 531 123 45 67';

  const tempNoteData = conversation ? tempNotes[conversation.id] : null;
  const tempNoteText = typeof tempNoteData === 'object' && tempNoteData !== null ? tempNoteData.note : tempNoteData;
  const tempNoteRole = typeof tempNoteData === 'object' && tempNoteData !== null ? (tempNoteData.role || '').toLowerCase() : '';

  const displayNote = tempNoteText || conversation?.lastDoctorNote || effectivePatient?.lastDoctorNote;
  const isDisplayNoteFromDoctor = tempNoteRole
    ? (tempNoteRole.includes('doctor') || tempNoteRole.includes('doktor') || tempNoteRole.includes('specialist'))
    : isCurrentUserDoctor;

  return (
    <div className="patient-panel" style={style}>
      {/* Header & Tabs */}
      <div className="patient-panel__header-section">
        <h2 className="patient-panel__main-title">AI Analizi & Hasta Durumu</h2>
        <div className="patient-panel__tabs">
          <button 
            className={`patient-panel__tab ${activeTab === 'Özet' ? 'active' : ''}`}
            onClick={() => handleTabChange('Özet')}
          >
            Özet
          </button>
          <button 
            className={`patient-panel__tab ${activeTab === 'Notlar' ? 'active' : ''}`}
            onClick={() => handleTabChange('Notlar')}
          >
            Notlar
          </button>
          <button 
            className={`patient-panel__tab ${activeTab === 'Dosyalar' || activeTab === 'Ekler' ? 'active' : ''}`}
            onClick={() => handleTabChange('Dosyalar')}
          >
            Dosyalar
          </button>
        </div>
      </div>

      <div className="patient-panel__scroll">
        {activeTab === 'Özet' && (
          <>
            {/* AI Analizi & Hasta Durumu */}
            <div className="patient-panel__ai-card">
              <div className="patient-panel__ai-content">
                <div className="patient-panel__ai-item">
                  <span className="patient-panel__ai-label">Konuşma Özeti:</span>
                  <span className="patient-panel__ai-summary-text">
                    {isSummaryLoading ? 'Analiz bekleniyor...' : (summaryData?.ozet || conversation?.status?.aiSummary || conversation?.analysis?.reason || 'Özet bulunamadı.')}
                  </span>
                </div>
                <div className="patient-panel__ai-item">
                  <span className="patient-panel__ai-label">Hastanın Niyeti:</span>
                  <span className="patient-panel__ai-tag patient-panel__ai-tag--intent">
                    {isSummaryLoading ? '...' : (summaryData?.niyet || conversation?.analysis?.intent || 'Randevu')}
                  </span>
                </div>
                <div className="patient-panel__ai-item">
                  <span className="patient-panel__ai-label">Risk Durumu:</span>
                  {(() => {
                    const rawRisk = isSummaryLoading
                      ? '...'
                      : (summaryData?.risk || (conversation?.analysis?.flags && conversation.analysis.flags.length > 0 ? 'Yüksek' : 'Düşük'));
                    const riskConfig = getRiskTagConfig(rawRisk);
                    return (
                      <span className={`patient-panel__ai-tag ${riskConfig.className}`}>
                        {riskConfig.label}
                      </span>
                    );
                  })()}
                </div>
                <div className="patient-panel__ai-item">
                  <span className="patient-panel__ai-label">Mevcut Durum:</span>
                  {(() => {
                    const status = getStatusDisplay(conversation?.state);
                    return (
                      <span className={`patient-panel__ai-tag ${status.tagClass || 'patient-panel__ai-tag--orange'}`}>
                        {status.label}
                      </span>
                    );
                  })()}
                </div>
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
                placeholder="Not yazın..."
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
                internalNotes.map((note) => {
                  const roleCode = (note.author?.role_code || note.author?.role || note.author_role || note.role || '').toLowerCase();
                  const authorName = (note.author?.name || note.author_name || '').toLowerCase();
                  const isDoctor = roleCode.includes('doctor') || roleCode.includes('doktor') || roleCode.includes('specialist') || authorName.includes('dr.') || authorName.includes('dr ') || authorName.includes('doktor');
                  const senderTitle = isDoctor ? 'Doktor Notu' : 'Resepsiyon Notu';
                  return (
                    <div key={note.id} className="patient-panel__note-message" style={{ position: 'relative' }}>
                      <div className="patient-panel__note-header">
                        <span className="patient-panel__note-sender">{senderTitle}</span>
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
                  );
                })
              ) : displayNote ? (
                <div className="patient-panel__note-message">
                  <div className="patient-panel__note-header">
                    <span className="patient-panel__note-sender">
                      {isDisplayNoteFromDoctor ? 'Doktor Notu' : 'Resepsiyon Notu'}
                    </span>
                  </div>
                  <div className="patient-panel__note-bubble" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span>{displayNote}</span>
                    <button
                      onClick={handleClearDisplayNote}
                      style={{ background: 'transparent', border: 'none', color: '#999', cursor: 'pointer', padding: '2px' }}
                      title="Notu Sil"
                    >
                      <FiTrash2 size={13} />
                    </button>
                  </div>
                </div>
              ) : (
                <div className="patient-panel__empty" style={{ margin: 'auto' }}>Henüz bir not eklenmemiş.</div>
              )}
            </div>
          </div>
        )}

        {(activeTab === 'Dosyalar' || activeTab === 'Ekler') && (
          (() => {
            const messageAttachments = (conversation?.messages || []).flatMap(m => m.attachments || []);
            const allFiles = [
              ...currentSessionFiles,
              ...messageAttachments.filter(mAtt => !currentSessionFiles.some(f => f.id === mAtt.id || (f.name === mAtt.name && f.size === mAtt.size)))
            ];

            return (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', padding: '0 24px' }}>
                <input
                  type="file"
                  ref={panelFileInputRef}
                  onChange={handlePanelFileUpload}
                  style={{ display: 'none' }}
                  accept="image/*,.pdf,.doc,.docx,.xls,.xlsx,.txt"
                />
                <button
                  type="button"
                  onClick={() => panelFileInputRef.current?.click()}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '6px',
                    padding: '8px 12px',
                    borderRadius: '8px',
                    border: '1px dashed #3B82F6',
                    backgroundColor: '#EFF6FF',
                    color: '#2563EB',
                    fontSize: '13px',
                    fontWeight: '600',
                    cursor: 'pointer',
                    width: '100%',
                  }}
                >
                  <FiPlus size={16} /> Yeni Dosya Yükle
                </button>

                {allFiles.length > 0 ? (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    {allFiles.map((att, idx) => {
                      const isImg = att.type?.startsWith('image/') || /\.(jpg|jpeg|png|webp|gif)$/i.test(att.name || '');
                      const formattedSize = att.size ? (att.size < 1024 * 1024 ? `${Math.round(att.size / 1024)} KB` : `${(att.size / (1024 * 1024)).toFixed(1)} MB`) : '';
                      return (
                        <div
                          key={att.id || idx}
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            padding: '10px 12px',
                            background: '#f8fafc',
                            borderRadius: '8px',
                            border: '1px solid #e2e8f0',
                            gap: '8px',
                          }}
                        >
                          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0, flex: 1 }}>
                            {isImg && att.dataUrl ? (
                              <img
                                src={att.dataUrl}
                                alt={att.name}
                                style={{ width: '32px', height: '32px', borderRadius: '4px', objectFit: 'cover', flexShrink: 0 }}
                              />
                            ) : (
                              <span style={{ fontSize: '18px', flexShrink: 0 }}>📄</span>
                            )}
                            <div style={{ display: 'flex', flexDirection: 'column', minWidth: 0 }}>
                              <span style={{ fontSize: '13px', fontWeight: 500, color: '#1e293b', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                {att.name || 'Ek dosya'}
                              </span>
                              {formattedSize && (
                                <span style={{ fontSize: '11px', color: '#64748b' }}>
                                  {formattedSize}
                                </span>
                              )}
                            </div>
                          </div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexShrink: 0 }}>
                            {att.dataUrl && (
                              <a
                                href={att.dataUrl}
                                download={att.name || 'dosya'}
                                target="_blank"
                                rel="noopener noreferrer"
                                title="İndir / Görüntüle"
                                style={{ color: '#2563EB', padding: '4px', display: 'flex', alignItems: 'center' }}
                              >
                                <FiDownload size={15} />
                              </a>
                            )}
                            {att.id && currentSessionFiles.some(f => f.id === att.id) && (
                              <button
                                onClick={() => dispatch(removeSessionFile({ sessionId: conversation.id, fileId: att.id }))}
                                title="Dosyayı Sil"
                                style={{ background: 'transparent', border: 'none', color: '#94a3b8', cursor: 'pointer', padding: '4px', display: 'flex', alignItems: 'center' }}
                              >
                                <FiTrash2 size={14} />
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="patient-panel__empty" style={{ margin: '30px auto' }}>Henüz dosya bulunmuyor.</div>
                )}
              </div>
            );
          })()
        )}
      </div>
      
      {/* Footer */}
      <div className="patient-panel__footer">
        © 2026 Taffs - Tüm hakları saklıdır
      </div>
    </div>
  );
}
