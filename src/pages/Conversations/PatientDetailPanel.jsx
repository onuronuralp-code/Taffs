import { useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useGetPatientByIdQuery } from '../../store/api/apiSlice';
import { openModal } from '../../store/slices/uiSlice';
import { FiEdit2, FiPlusCircle, FiUser } from 'react-icons/fi';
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

  const [activeTab, setActiveTab] = useState('Özet');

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

            {/* AI Analizi */}
            <div className="patient-panel__section">
              <h4 className="patient-panel__section-title">AI Analizi</h4>
              <div className="patient-panel__ai-row">
                <span className="patient-panel__ai-label">Niyet:</span>
                <span className="patient-panel__ai-value">{conversation?.analysis?.intent || 'Yeni akış bekleniyor'}</span>
              </div>
              <div className="patient-panel__ai-row">
                <span className="patient-panel__ai-label">Risk:</span>
                <span className="patient-panel__ai-value">{conversation?.analysis?.risk || 'Güvenli'}</span>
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
          <div className="patient-panel__section" style={{ padding: '0 24px', flex: 1, display: 'flex', flexDirection: 'column', gap: '16px' }}>
            {displayNote ? (
              <div className="patient-panel__note-message">
                <div className="patient-panel__note-header">
                  <span className="patient-panel__note-sender">Not</span>
                  <span className="patient-panel__note-time">Bugün</span>
                </div>
                <div className="patient-panel__note-bubble">
                  {displayNote}
                </div>
              </div>
            ) : (
              <div className="patient-panel__empty" style={{ margin: 'auto' }}>Henüz bir not eklenmemiş.</div>
            )}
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
