import { useState, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { useSelector, useDispatch } from 'react-redux';
import { closeModal, addTempDoctorNote, addTempTreatment } from '../../store/slices/uiSlice';
import {
  useAddDoctorNoteMutation,
  useMarkConvertedMutation,
  useCloseSessionMutation,
  useMarkLostMutation,
  useAddAppointmentMutation,
  useGetConversationsQuery,
  apiSlice,
} from '../../store/api/apiSlice';
import Modal from '../../components/common/Modal';
import Button from '../../components/common/Button';
import { FiAlertCircle } from 'react-icons/fi';
import './ConversationsModals.css';

export default function ConversationsModals() {
  const dispatch = useDispatch();
  const activeModal = useSelector((state) => state.ui.activeModal);
  const sessionId = useSelector((state) => state.ui.selectedConversationId);
  const patientId = useSelector((state) => state.ui.selectedPatientId);

  const [addDoctorNote] = useAddDoctorNoteMutation();
  const [markConverted] = useMarkConvertedMutation();
  const [closeSession] = useCloseSessionMutation();
  const [markLost] = useMarkLostMutation();
  const [addAppointment] = useAddAppointmentMutation();
  const { data: conversations } = useGetConversationsQuery();

  const { register: regNote, handleSubmit: handleNote, reset: resetNote, formState: { errors: errorsNote } } = useForm();
  const { register: regLost, handleSubmit: handleLost, reset: resetLost, formState: { errors: errorsLost } } = useForm();

  const [closeNote, setCloseNote] = useState('');
  const [treatment, setTreatment] = useState('');

  // Appointment modal state
  const tempPatientNames = useSelector((state) => state.ui.tempPatientNames || {});
  const currentConv = conversations?.find((c) => c.id === sessionId);
  const currentPatientName =
    tempPatientNames[patientId] ||
    currentConv?.patientName ||
    currentConv?.patientId ||
    patientId ||
    '';

  const [aptPatientName, setAptPatientName] = useState('');
  const [aptDoctor, setAptDoctor] = useState('Dr. Mehmet Yılmaz');
  const [aptDate, setAptDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [aptTime, setAptTime] = useState('14:00');
  const [aptDuration, setAptDuration] = useState(30);
  const [aptTreatment, setAptTreatment] = useState('Muayene & Konsültasyon');
  const [aptNotes, setAptNotes] = useState('');
  const [isSubmittingApt, setIsSubmittingApt] = useState(false);

  useEffect(() => {
    if (activeModal === 'createAppointment') {
      setAptPatientName(currentPatientName);
      setAptDate(new Date().toISOString().split('T')[0]);
      setAptTime('14:00');
      setAptDuration(30);
      setAptTreatment('Muayene & Konsültasyon');
      setAptNotes('');
    }
  }, [activeModal, currentPatientName]);

  const currentUser = useSelector((state) => state.auth.user);

  if (!activeModal || !sessionId) return null;

  const onNoteSubmit = async (data) => {
    const role = currentUser?.role || 'staff';
    dispatch(addTempDoctorNote({ sessionId, note: data.note, role }));
    await addDoctorNote({ sessionId, note: data.note });
    resetNote();
    dispatch(closeModal());
  };

  const onLostSubmit = async (data) => {
    await markLost({ sessionId, reason: data.reason });
    resetLost();
    dispatch(closeModal());
  };

  const handleConvert = async () => {
    await markConverted(sessionId);
    dispatch(closeModal());
  };

  const handleClose = async () => {
    await closeSession(sessionId);
    dispatch(closeModal());
  };

  const handleCloseNoteSubmit = async (e) => {
    e.preventDefault();
    let finalNote = closeNote.trim();
    if (treatment.trim()) {
      dispatch(addTempTreatment({ sessionId, treatment: treatment.trim() }));
      finalNote = `İlgili İşlem: ${treatment.trim()}\n${finalNote}`.trim();
      
      // Update patient list cache directly
      if (patientId) {
        dispatch(
          apiSlice.util.updateQueryData('getPatients', undefined, (draft) => {
            const patient = draft.find(p => p.phone === patientId || p.id === patientId);
            if (patient) {
              patient.tempTreatment = treatment.trim();
            }
          })
        );
      }
    }
    
    if (finalNote) {
      const role = currentUser?.role || 'staff';
      dispatch(addTempDoctorNote({ sessionId, note: finalNote, role }));
      await addDoctorNote({ sessionId, note: finalNote });
    }
    await closeSession(sessionId);
    setCloseNote('');
    setTreatment('');
    dispatch(closeModal());
  };

  return (
    <>


      {/* 2. Add Note Modal */}
      <Modal
        isOpen={activeModal === 'addNote'}
        onClose={() => dispatch(closeModal())}
        title="Not Ekle"
      >
        <form className="conversations-modal-form" onSubmit={handleNote(onNoteSubmit)}>
          <div className="conversations-modal-form__field">
            <label className="conversations-modal-form__label">Not İçeriği *</label>
            <textarea
              className={`conversations-modal-form__textarea ${errorsNote.note ? 'conversations-modal-form__input--error' : ''}`}
              placeholder="Notunuzu buraya giriniz..."
              rows={4}
              {...regNote('note', { required: 'Not boş olamaz' })}
            />
            {errorsNote.note && (
              <span className="conversations-modal-form__error">
                <FiAlertCircle size={12} /> {errorsNote.note.message}
              </span>
            )}
          </div>
          <div className="conversations-modal-form__actions">
            <Button variant="ghost" onClick={() => dispatch(closeModal())} type="button">İptal</Button>
            <Button variant="primary" type="submit">Notu Ekle</Button>
          </div>
        </form>
      </Modal>

      {/* 3. Update Status Modal */}
      <Modal
        isOpen={activeModal === 'updateStatus'}
        onClose={() => dispatch(closeModal())}
        title="Konuşma Durumunu Güncelle"
      >
        <div className="conversations-status-modal">
          <div className="conversations-status-modal__shortcuts">
            <div className="status-shortcut-card">
              <h4>Randevu Alındı</h4>
              <p>Konuşmayı "Randevu Alındı" durumuna günceller.</p>
              <Button variant="success" size="sm" onClick={handleConvert}>
                Randevu Alındı Olarak İşaretle
              </Button>
            </div>

            <div className="status-shortcut-card">
              <h4>Konuşmayı Kapat</h4>
              <p>Konuşmayı başarıyla tamamlayıp kapatır.</p>
              <Button variant="primary" size="sm" onClick={handleClose}>
                Konuşmayı Kapat
              </Button>
            </div>
          </div>

          <div className="status-divider">veya</div>

          <form className="conversations-modal-form" onSubmit={handleLost(onLostSubmit)}>
            <div className="conversations-modal-form__field">
              <label className="conversations-modal-form__label">Hasta Kaybedildi Nedeni</label>
              <input
                className={`conversations-modal-form__input ${errorsLost.reason ? 'conversations-modal-form__input--error' : ''}`}
                placeholder="Kaybedilme nedenini yazınız..."
                {...regLost('reason', { required: 'Kaybedilme nedeni zorunludur' })}
              />
              {errorsLost.reason && (
                <span className="conversations-modal-form__error">
                  <FiAlertCircle size={12} /> {errorsLost.reason.message}
                </span>
              )}
            </div>
            <div className="conversations-modal-form__actions">
              <Button variant="ghost" onClick={() => dispatch(closeModal())} type="button">İptal</Button>
              <Button variant="danger" type="submit">Hasta Kaybedildi Olarak İşaretle</Button>
            </div>
          </form>
        </div>
      </Modal>

      {/* 4. Schedule Follow Up Modal */}
      <Modal
        isOpen={activeModal === 'scheduleFollowUp'}
        onClose={() => dispatch(closeModal())}
        title="Takip Tarihi Belirle"
      >
        <div className="conversations-modal-form">
          <p style={{ marginBottom: 'var(--space-4)', color: 'var(--color-gray-600)' }}>
            Bu hasta için planlanan takip tarihi sistemde güncellenecektir.
          </p>
          <div className="conversations-modal-form__field">
            <label className="conversations-modal-form__label">Takip Tarihi</label>
            <input type="date" className="conversations-modal-form__input" defaultValue={new Date().toISOString().split('T')[0]} />
          </div>
          <div className="conversations-modal-form__actions">
            <Button variant="ghost" onClick={() => dispatch(closeModal())}>İptal</Button>
            <Button variant="primary" onClick={() => dispatch(closeModal())}>Kaydet</Button>
          </div>
        </div>
      </Modal>

      {/* 5. Close Session with Note Modal */}
      <Modal
        isOpen={activeModal === 'closeSessionNote'}
        onClose={() => { dispatch(closeModal()); setCloseNote(''); setTreatment(''); }}
        title="Sohbeti Bitir"
      >
        <form className="conversations-modal-form" onSubmit={handleCloseNoteSubmit}>
          <div className="conversations-modal-form__field">
            <label className="conversations-modal-form__label">İlgili İşlem (Opsiyonel)</label>
            <input
              type="text"
              className="conversations-modal-form__input"
              placeholder="Örn: Zirkonyum Kaplama, İmplant..."
              value={treatment}
              onChange={(e) => setTreatment(e.target.value)}
            />
          </div>
          <div className="conversations-modal-form__field">
            <label className="conversations-modal-form__label">Kapanış Notu (İsteğe bağlı)</label>
            <textarea
              className="conversations-modal-form__textarea"
              placeholder="Konuşma kapatılmadan önce eklenecek notu yazınız..."
              rows={4}
              value={closeNote}
              onChange={(e) => setCloseNote(e.target.value)}
            />
          </div>
          <div className="conversations-modal-form__actions">
            <Button variant="ghost" onClick={() => { dispatch(closeModal()); setCloseNote(''); setTreatment(''); }} type="button">İptal</Button>
            <Button variant="danger" type="submit" style={{ backgroundColor: '#dc2626', color: 'white', border: 'none' }}>
              Notu Kaydet ve Sohbeti Bitir
            </Button>
          </div>
        </form>
      </Modal>

      {/* 6. Create Appointment Modal */}
      <Modal
        isOpen={activeModal === 'createAppointment'}
        onClose={() => dispatch(closeModal())}
        title="Yeni Randevu Oluştur"
      >
        <form
          className="conversations-modal-form"
          onSubmit={async (e) => {
            e.preventDefault();
            setIsSubmittingApt(true);
            try {
              const finalPatientName = aptPatientName.trim() || currentPatientName || 'Hasta';
              const aptData = {
                patientName: finalPatientName,
                doctorName: aptDoctor,
                date: aptDate,
                time: aptTime,
                duration: Number(aptDuration) || 30,
                treatment: aptTreatment.trim() || 'Muayene & Konsültasyon',
                notes: aptNotes.trim(),
                phone: patientId,
                sessionId,
              };

              await addAppointment(aptData);

              // Add note to conversation
              const noteText = `🗓️ Randevu Oluşturuldu: ${aptDate} saat ${aptTime} - ${aptDoctor} (${aptTreatment || 'Muayene'})`;
              const role = currentUser?.role || 'staff';
              dispatch(addTempDoctorNote({ sessionId, note: noteText, role }));
              try {
                await addDoctorNote({ sessionId, note: noteText });
              } catch {}

              dispatch(closeModal());
            } finally {
              setIsSubmittingApt(false);
            }
          }}
        >
          <div className="conversations-modal-form__field">
            <label className="conversations-modal-form__label">Hasta Adı *</label>
            <input
              type="text"
              className="conversations-modal-form__input"
              value={aptPatientName}
              onChange={(e) => setAptPatientName(e.target.value)}
              placeholder="Hasta adı"
              required
            />
          </div>

          <div className="conversations-modal-form__field">
            <label className="conversations-modal-form__label">Doktor *</label>
            <select
              className="conversations-modal-form__select"
              value={aptDoctor}
              onChange={(e) => setAptDoctor(e.target.value)}
              required
            >
              <option value="Dr. Mehmet Yılmaz">Dr. Mehmet Yılmaz</option>
              <option value="Dr. Ayşe Demir">Dr. Ayşe Demir</option>
              <option value="Dr. Can Öztürk">Dr. Can Öztürk</option>
              <option value="Dr. Elif Kara">Dr. Elif Kara</option>
            </select>
          </div>

          <div className="conversations-modal-form__row">
            <div className="conversations-modal-form__field">
              <label className="conversations-modal-form__label">Tarih *</label>
              <input
                type="date"
                className="conversations-modal-form__input"
                value={aptDate}
                onChange={(e) => setAptDate(e.target.value)}
                required
              />
            </div>
            <div className="conversations-modal-form__field">
              <label className="conversations-modal-form__label">Saat *</label>
              <input
                type="time"
                className="conversations-modal-form__input"
                value={aptTime}
                onChange={(e) => setAptTime(e.target.value)}
                required
              />
            </div>
          </div>

          <div className="conversations-modal-form__row">
            <div className="conversations-modal-form__field">
              <label className="conversations-modal-form__label">Süre (dk)</label>
              <input
                type="number"
                className="conversations-modal-form__input"
                value={aptDuration}
                onChange={(e) => setAptDuration(e.target.value)}
                min="15"
                step="15"
              />
            </div>
            <div className="conversations-modal-form__field">
              <label className="conversations-modal-form__label">Tedavi Türü</label>
              <input
                type="text"
                className="conversations-modal-form__input"
                placeholder="Örn: Muayene, Zirkonyum..."
                value={aptTreatment}
                onChange={(e) => setAptTreatment(e.target.value)}
              />
            </div>
          </div>

          <div className="conversations-modal-form__field">
            <label className="conversations-modal-form__label">Notlar (İsteğe bağlı)</label>
            <textarea
              className="conversations-modal-form__textarea"
              placeholder="Randevu ile ilgili notlar..."
              rows={2}
              value={aptNotes}
              onChange={(e) => setAptNotes(e.target.value)}
            />
          </div>

          <div className="conversations-modal-form__actions">
            <Button variant="ghost" onClick={() => dispatch(closeModal())} type="button">
              İptal
            </Button>
            <Button variant="primary" type="submit" disabled={isSubmittingApt} id="btn-submit-appointment">
              {isSubmittingApt ? 'Kaydediliyor...' : 'Randevu Oluştur'}
            </Button>
          </div>
        </form>
      </Modal>
    </>
  );
}
