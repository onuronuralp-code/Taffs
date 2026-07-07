import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useGetAppointmentsQuery, useAddAppointmentMutation } from '../../store/api/apiSlice';
import Button from '../../components/common/Button';
import Modal from '../../components/common/Modal';
import { FiPlus, FiCalendar, FiClock, FiUser, FiAlertCircle } from 'react-icons/fi';
import './AppointmentsPage.css';

const statusConfig = {
  'planlandı': { label: 'Planlandı', color: 'var(--color-primary)', bg: 'var(--color-primary-50)' },
  'acil': { label: 'Acil', color: 'var(--color-danger)', bg: 'var(--color-danger-light)' },
  'tamamlandı': { label: 'Tamamlandı', color: 'var(--color-success)', bg: 'var(--color-success-light)' },
  'iptal': { label: 'İptal', color: 'var(--color-gray-500)', bg: 'var(--color-gray-100)' },
  'onay bekliyor': { label: 'Onay Bekliyor', color: 'var(--color-warning-dark)', bg: 'var(--color-warning-light)' },
};

export default function AppointmentsPage() {
  const { data: appointments, isLoading } = useGetAppointmentsQuery();
  const [addAppointment] = useAddAppointmentMutation();
  const [showModal, setShowModal] = useState(false);
  const { register, handleSubmit, reset, formState: { errors } } = useForm();

  const onSubmit = async (data) => {
    await addAppointment(data);
    reset();
    setShowModal(false);
  };

  const sortedAppointments = [...(appointments || [])].sort(
    (a, b) => new Date(a.date + 'T' + a.time) - new Date(b.date + 'T' + b.time)
  );

  if (isLoading) {
    return (
      <div className="appointments-page">
        <div className="appointments-page__loading">
          <div className="loading-spinner"></div>
          <span>Yükleniyor...</span>
        </div>
      </div>
    );
  }

  return (
    <div className="appointments-page">
      <div className="appointments-page__header">
        <div>
          <h1 className="appointments-page__title">Randevular</h1>
          <p className="appointments-page__subtitle">Randevuları yönetin ve yeni randevu oluşturun</p>
        </div>
        <Button variant="primary" icon={<FiPlus />} onClick={() => setShowModal(true)} id="btn-new-appointment">
          Yeni Randevu
        </Button>
      </div>

      <div className="appointments-page__grid">
        {sortedAppointments.map((apt) => {
          const status = statusConfig[apt.status] || statusConfig['planlandı'];
          return (
            <div className="appointment-card" key={apt.id}>
              <div className="appointment-card__header">
                <span
                  className="appointment-card__status"
                  style={{ backgroundColor: status.bg, color: status.color }}
                >
                  {status.label}
                </span>
                <span className="appointment-card__date">
                  <FiCalendar size={13} />
                  {new Date(apt.date).toLocaleDateString('tr-TR', {
                    day: 'numeric', month: 'long', year: 'numeric',
                  })}
                </span>
              </div>

              <h3 className="appointment-card__patient">
                <FiUser size={15} />
                {apt.patientName}
              </h3>

              <div className="appointment-card__details">
                <div className="appointment-card__detail">
                  <FiClock size={13} />
                  <span>{apt.time} ({apt.duration} dk)</span>
                </div>
                <div className="appointment-card__detail">
                  <FiUser size={13} />
                  <span>{apt.doctorName}</span>
                </div>
              </div>

              <div className="appointment-card__treatment">{apt.treatment}</div>

              {apt.notes && (
                <p className="appointment-card__notes">{apt.notes}</p>
              )}
            </div>
          );
        })}
      </div>

      {/* New Appointment Modal */}
      <Modal isOpen={showModal} onClose={() => setShowModal(false)} title="Yeni Randevu Oluştur">
        <form className="appointment-form" onSubmit={handleSubmit(onSubmit)}>
          <div className="appointment-form__field">
            <label className="appointment-form__label">Hasta Adı *</label>
            <input
              className={`appointment-form__input ${errors.patientName ? 'appointment-form__input--error' : ''}`}
              placeholder="Hasta adı girin"
              {...register('patientName', { required: 'Hasta adı zorunludur' })}
            />
            {errors.patientName && (
              <span className="appointment-form__error">
                <FiAlertCircle size={12} /> {errors.patientName.message}
              </span>
            )}
          </div>

          <div className="appointment-form__field">
            <label className="appointment-form__label">Doktor *</label>
            <select
              className={`appointment-form__select ${errors.doctorName ? 'appointment-form__input--error' : ''}`}
              {...register('doctorName', { required: 'Doktor seçimi zorunludur' })}
            >
              <option value="">Doktor seçin</option>
              <option value="Dr. Mehmet Yılmaz">Dr. Mehmet Yılmaz</option>
              <option value="Dr. Ayşe Demir">Dr. Ayşe Demir</option>
              <option value="Dr. Can Öztürk">Dr. Can Öztürk</option>
              <option value="Dr. Elif Kara">Dr. Elif Kara</option>
            </select>
            {errors.doctorName && (
              <span className="appointment-form__error">
                <FiAlertCircle size={12} /> {errors.doctorName.message}
              </span>
            )}
          </div>

          <div className="appointment-form__row">
            <div className="appointment-form__field">
              <label className="appointment-form__label">Tarih *</label>
              <input
                type="date"
                className={`appointment-form__input ${errors.date ? 'appointment-form__input--error' : ''}`}
                {...register('date', { required: 'Tarih zorunludur' })}
              />
              {errors.date && (
                <span className="appointment-form__error">
                  <FiAlertCircle size={12} /> {errors.date.message}
                </span>
              )}
            </div>
            <div className="appointment-form__field">
              <label className="appointment-form__label">Saat *</label>
              <input
                type="time"
                className={`appointment-form__input ${errors.time ? 'appointment-form__input--error' : ''}`}
                {...register('time', { required: 'Saat zorunludur' })}
              />
              {errors.time && (
                <span className="appointment-form__error">
                  <FiAlertCircle size={12} /> {errors.time.message}
                </span>
              )}
            </div>
          </div>

          <div className="appointment-form__row">
            <div className="appointment-form__field">
              <label className="appointment-form__label">Süre (dk)</label>
              <input
                type="number"
                className="appointment-form__input"
                defaultValue={30}
                {...register('duration')}
              />
            </div>
            <div className="appointment-form__field">
              <label className="appointment-form__label">Tedavi Türü</label>
              <input
                className="appointment-form__input"
                placeholder="Tedavi türünü girin"
                {...register('treatment')}
              />
            </div>
          </div>

          <div className="appointment-form__field">
            <label className="appointment-form__label">Notlar</label>
            <textarea
              className="appointment-form__textarea"
              placeholder="Ek notlar..."
              rows={3}
              {...register('notes')}
            />
          </div>

          <div className="appointment-form__actions">
            <Button variant="ghost" onClick={() => setShowModal(false)} type="button">
              İptal
            </Button>
            <Button variant="primary" type="submit" id="btn-save-appointment">
              Randevu Oluştur
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
