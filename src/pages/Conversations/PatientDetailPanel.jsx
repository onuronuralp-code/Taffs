import { useState } from 'react';
import { useGetPatientByIdQuery } from '../../store/api/apiSlice';
import { FiEdit2, FiPlusCircle, FiUser } from 'react-icons/fi';
import { FaTooth } from 'react-icons/fa';
import Avatar from '../../components/common/Avatar';
import './PatientDetailPanel.css';

export default function PatientDetailPanel({ patientId, conversation }) {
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

  const patientName = patient.name !== patient.phone ? patient.name : (conversation?.patientName || patient.name);
  const patientPhone = patient.phone || '+90 531 123 45 67';

  return (
    <div className="patient-panel">
      {/* Header & Tabs */}
      <div className="patient-panel__header-section">
        <h2 className="patient-panel__main-title">Banko Karar<br/>Paneli</h2>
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

            {/* Badge */}
            <div className="patient-panel__badge-container">
              <span className="patient-panel__status-badge patient-panel__status-badge--solid">Mevcut Hasta</span>
            </div>

            {/* İlgili İşlemler */}
            <div className="patient-panel__section">
              <h4 className="patient-panel__section-title">İlgili İşlemler</h4>
              <div className="patient-panel__row">
                <FaTooth className="patient-panel__icon-dark" />
                <span className="patient-panel__text">{patient.treatmentTags?.[0] || 'Zirkonyum Kaplama'}</span>
              </div>
            </div>

            {/* Atanan Doktor */}
            <div className="patient-panel__section">
              <h4 className="patient-panel__section-title">Atanan Doktor</h4>
              <div className="patient-panel__row">
                <FiUser className="patient-panel__icon-dark" />
                <span className="patient-panel__text">{patient.doctor || 'Dt. Demet Horoz'}</span>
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

            {/* Son Doktor Notu */}
            <div className="patient-panel__section">
              <h4 className="patient-panel__section-title">Son Doktor Notu:</h4>
              <p className="patient-panel__note-text">
                {conversation?.lastDoctorNote || patient?.lastDoctorNote || 'Hasta zirkonyum kaplama için uygun. Muayene sonrası tedavi pl...'}
              </p>
              <a href="#" className="patient-panel__link" onClick={(e) => { e.preventDefault(); setActiveTab('Notlar'); }}>Tümünü Gör</a>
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
              <h4 className="patient-panel__support-title">Desteğe mi ihtiyacınızız</h4>
              <p className="patient-panel__support-desc">Ekibimizle hızlıca iletişime geçin.</p>
              <button className="patient-panel__support-btn">Destek Talebi Oluştur</button>
            </div>
          </>
        )}

        {activeTab === 'Notlar' && (
          <div className="patient-panel__section" style={{ padding: '0 24px', flex: 1, display: 'flex', flexDirection: 'column', gap: '16px' }}>
            {(conversation?.lastDoctorNote || patient?.lastDoctorNote) ? (
              <div className="patient-panel__note-message">
                <div className="patient-panel__note-header">
                  <span className="patient-panel__note-sender">Doktor Notu</span>
                  <span className="patient-panel__note-time">Bugün</span>
                </div>
                <div className="patient-panel__note-bubble">
                  {conversation?.lastDoctorNote || patient?.lastDoctorNote}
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
