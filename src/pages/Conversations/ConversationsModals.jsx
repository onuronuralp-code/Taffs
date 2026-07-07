import { useForm } from 'react-hook-form';
import { useSelector, useDispatch } from 'react-redux';
import { closeModal } from '../../store/slices/uiSlice';
import {
  useAssignDoctorMutation,
  useAddDoctorNoteMutation,
  useMarkConvertedMutation,
  useCloseSessionMutation,
  useMarkLostMutation,
} from '../../store/api/apiSlice';
import Modal from '../../components/common/Modal';
import Button from '../../components/common/Button';
import { FiAlertCircle } from 'react-icons/fi';
import './ConversationsModals.css';

export default function ConversationsModals() {
  const dispatch = useDispatch();
  const activeModal = useSelector((state) => state.ui.activeModal);
  const sessionId = useSelector((state) => state.ui.selectedConversationId);

  const [assignDoctor] = useAssignDoctorMutation();
  const [addDoctorNote] = useAddDoctorNoteMutation();
  const [markConverted] = useMarkConvertedMutation();
  const [closeSession] = useCloseSessionMutation();
  const [markLost] = useMarkLostMutation();

  const { register: regAssign, handleSubmit: handleAssign, reset: resetAssign, formState: { errors: errorsAssign } } = useForm();
  const { register: regNote, handleSubmit: handleNote, reset: resetNote, formState: { errors: errorsNote } } = useForm();
  const { register: regLost, handleSubmit: handleLost, reset: resetLost, formState: { errors: errorsLost } } = useForm();

  if (!activeModal || !sessionId) return null;

  const onAssignSubmit = async (data) => {
    await assignDoctor({ sessionId, doctorName: data.doctorName });
    resetAssign();
    dispatch(closeModal());
  };

  const onNoteSubmit = async (data) => {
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

  return (
    <>
      {/* 1. Redirect / Assign Doctor Modal */}
      <Modal
        isOpen={activeModal === 'redirectDoctor'}
        onClose={() => dispatch(closeModal())}
        title="Doktora Yönlendir"
      >
        <form className="conversations-modal-form" onSubmit={handleAssign(onAssignSubmit)}>
          <div className="conversations-modal-form__field">
            <label className="conversations-modal-form__label">Doktor Seçiniz *</label>
            <select
              className={`conversations-modal-form__select ${errorsAssign.doctorName ? 'conversations-modal-form__input--error' : ''}`}
              {...regAssign('doctorName', { required: 'Doktor seçimi zorunludur' })}
            >
              <option value="">Seçiniz...</option>
              <option value="Dr. Mehmet Yılmaz">Dr. Mehmet Yılmaz</option>
              <option value="Dr. Ayşe Demir">Dr. Ayşe Demir</option>
              <option value="Dr. Can Öztürk">Dr. Can Öztürk</option>
              <option value="Dr. Elif Kara">Dr. Elif Kara</option>
            </select>
            {errorsAssign.doctorName && (
              <span className="conversations-modal-form__error">
                <FiAlertCircle size={12} /> {errorsAssign.doctorName.message}
              </span>
            )}
          </div>
          <div className="conversations-modal-form__actions">
            <Button variant="ghost" onClick={() => dispatch(closeModal())} type="button">İptal</Button>
            <Button variant="primary" type="submit">Yönlendir</Button>
          </div>
        </form>
      </Modal>

      {/* 2. Add Doctor Note Modal */}
      <Modal
        isOpen={activeModal === 'addNote'}
        onClose={() => dispatch(closeModal())}
        title="Doktor Notu Ekle"
      >
        <form className="conversations-modal-form" onSubmit={handleNote(onNoteSubmit)}>
          <div className="conversations-modal-form__field">
            <label className="conversations-modal-form__label">Not İçeriği *</label>
            <textarea
              className={`conversations-modal-form__textarea ${errorsNote.note ? 'conversations-modal-form__input--error' : ''}`}
              placeholder="Doktor notunu buraya giriniz..."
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
    </>
  );
}
