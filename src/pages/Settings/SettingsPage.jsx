import { useForm } from 'react-hook-form';
import Button from '../../components/common/Button';
import { FiSave } from 'react-icons/fi';
import './SettingsPage.css';

export default function SettingsPage() {
  const { register, handleSubmit, formState: { errors, isDirty } } = useForm({
    defaultValues: {
      clinicName: 'Dental Clinic',
      phone: '+90 212 xxx xx xx',
      email: 'info@dentalclinic.com',
      address: 'İstanbul, Türkiye',
      workStart: '09:00',
      workEnd: '18:00',
      lunchStart: '12:00',
      lunchEnd: '13:00',
      appointmentDuration: '30',
      notifyNewPatient: true,
      notifyAppointment: true,
      notifyRisky: true,
      notifyAI: false,
    },
  });

  const onSubmit = (data) => {
    console.log('Settings saved:', data);
    alert('Ayarlar kaydedildi!');
  };

  return (
    <div className="settings-page">
      <div className="settings-page__header">
        <h1 className="settings-page__title">Ayarlar</h1>
        <p className="settings-page__subtitle">Klinik bilgilerini ve tercihlerinizi yönetin</p>
      </div>

      <form className="settings-form" onSubmit={handleSubmit(onSubmit)}>
        {/* Clinic Info */}
        <section className="settings-section">
          <h2 className="settings-section__title">Klinik Bilgileri</h2>
          <div className="settings-section__grid">
            <div className="settings-field">
              <label className="settings-field__label">Klinik Adı</label>
              <input
                className="settings-field__input"
                {...register('clinicName', { required: true })}
              />
            </div>
            <div className="settings-field">
              <label className="settings-field__label">Telefon</label>
              <input
                className="settings-field__input"
                {...register('phone')}
              />
            </div>
            <div className="settings-field">
              <label className="settings-field__label">E-posta</label>
              <input
                className="settings-field__input"
                type="email"
                {...register('email')}
              />
            </div>
            <div className="settings-field settings-field--full">
              <label className="settings-field__label">Adres</label>
              <textarea
                className="settings-field__textarea"
                rows={2}
                {...register('address')}
              />
            </div>
          </div>
        </section>

        {/* Working Hours */}
        <section className="settings-section">
          <h2 className="settings-section__title">Çalışma Saatleri</h2>
          <div className="settings-section__grid">
            <div className="settings-field">
              <label className="settings-field__label">Açılış Saati</label>
              <input type="time" className="settings-field__input" {...register('workStart')} />
            </div>
            <div className="settings-field">
              <label className="settings-field__label">Kapanış Saati</label>
              <input type="time" className="settings-field__input" {...register('workEnd')} />
            </div>
            <div className="settings-field">
              <label className="settings-field__label">Öğle Arası Başlangıç</label>
              <input type="time" className="settings-field__input" {...register('lunchStart')} />
            </div>
            <div className="settings-field">
              <label className="settings-field__label">Öğle Arası Bitiş</label>
              <input type="time" className="settings-field__input" {...register('lunchEnd')} />
            </div>
            <div className="settings-field">
              <label className="settings-field__label">Varsayılan Randevu Süresi (dk)</label>
              <input type="number" className="settings-field__input" {...register('appointmentDuration')} />
            </div>
          </div>
        </section>

        {/* Notifications */}
        <section className="settings-section">
          <h2 className="settings-section__title">Bildirim Tercihleri</h2>
          <div className="settings-section__checkboxes">
            <label className="settings-checkbox">
              <input type="checkbox" className="settings-checkbox__input" {...register('notifyNewPatient')} />
              <span className="settings-checkbox__custom"></span>
              <span className="settings-checkbox__label">Yeni hasta kaydı bildirimi</span>
            </label>
            <label className="settings-checkbox">
              <input type="checkbox" className="settings-checkbox__input" {...register('notifyAppointment')} />
              <span className="settings-checkbox__custom"></span>
              <span className="settings-checkbox__label">Randevu hatırlatma bildirimi</span>
            </label>
            <label className="settings-checkbox">
              <input type="checkbox" className="settings-checkbox__input" {...register('notifyRisky')} />
              <span className="settings-checkbox__custom"></span>
              <span className="settings-checkbox__label">Riskli hasta uyarı bildirimi</span>
            </label>
            <label className="settings-checkbox">
              <input type="checkbox" className="settings-checkbox__input" {...register('notifyAI')} />
              <span className="settings-checkbox__custom"></span>
              <span className="settings-checkbox__label">AI analiz sonuç bildirimi</span>
            </label>
          </div>
        </section>

        <div className="settings-form__actions">
          <Button type="submit" variant="primary" icon={<FiSave />} id="btn-save-settings">
            Ayarları Kaydet
          </Button>
        </div>
      </form>
    </div>
  );
}
