import { useState } from 'react';
import { useGetPatientsQuery } from '../../store/api/apiSlice';
import Badge from '../../components/common/Badge';
import SearchInput from '../../components/common/SearchInput';
import { FiFilter } from 'react-icons/fi';
import './PatientListPage.css';

export default function PatientListPage() {
  const { data: patients, isLoading } = useGetPatientsQuery();
  const [search, setSearch] = useState('');
  const [filterType, setFilterType] = useState('all');

  const filtered = (patients || []).filter((p) => {
    const matchSearch = p.name.toLowerCase().includes(search.toLowerCase()) ||
      p.phone.includes(search) || p.email.toLowerCase().includes(search.toLowerCase());
    const matchType = filterType === 'all' || p.patientType === filterType;
    return matchSearch && matchType;
  });

  if (isLoading) {
    return (
      <div className="patient-list-page">
        <div className="patient-list-page__loading">
          <div className="loading-spinner"></div>
          <span>Yükleniyor...</span>
        </div>
      </div>
    );
  }

  return (
    <div className="patient-list-page">
      <div className="patient-list-page__header">
        <h1 className="patient-list-page__title">Hasta Listesi</h1>
        <p className="patient-list-page__subtitle">Tüm hasta kayıtlarını görüntüleyin</p>
      </div>

      <div className="patient-list-page__toolbar">
        <div className="patient-list-page__search">
          <SearchInput value={search} onChange={setSearch} placeholder="Hasta adı, telefon veya e-posta ara..." />
        </div>
        <div className="patient-list-page__filters">
          <FiFilter className="patient-list-page__filter-icon" />
          <select
            className="patient-list-page__filter-select"
            value={filterType}
            onChange={(e) => setFilterType(e.target.value)}
          >
            <option value="all">Tümü</option>
            <option value="mevcut">Mevcut Hasta</option>
            <option value="potansiyel">Potansiyel Hasta</option>
          </select>
        </div>
      </div>

      <div className="patient-list-page__table-wrapper">
        <table className="patient-table">
          <thead>
            <tr>
              <th>Hasta Adı</th>
              <th>Telefon</th>
              <th>E-posta</th>
              <th>Tip</th>
              <th>İşlem</th>
              <th>Doktor</th>
              <th>Son Ziyaret</th>
              <th>Öncelik</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((patient) => (
              <tr key={patient.id} className="patient-table__row">
                <td>
                  <div className="patient-table__name">
                    <div className="patient-table__avatar" style={{
                      backgroundColor: patient.patientType === 'mevcut' ? 'var(--color-primary-50)' : 'var(--color-warning-light)',
                      color: patient.patientType === 'mevcut' ? 'var(--color-primary)' : 'var(--color-warning-dark)',
                    }}>
                      {patient.name.charAt(0)}
                    </div>
                    <div>
                      <span className="patient-table__full-name">{patient.name}</span>
                      <span className="patient-table__meta">{patient.age} yaş, {patient.gender}</span>
                    </div>
                  </div>
                </td>
                <td className="patient-table__cell">{patient.phone}</td>
                <td className="patient-table__cell">{patient.email}</td>
                <td><Badge type={patient.patientType} /></td>
                <td className="patient-table__cell">
                  {patient.treatments?.length > 0 
                    ? patient.treatments.join(', ') 
                    : (patient.tempTreatment || '—')}
                </td>
                <td className="patient-table__cell">{patient.doctor || '—'}</td>
                <td className="patient-table__cell">{patient.lastVisit || '—'}</td>
                <td>
                  <span className={`patient-table__priority patient-table__priority--${patient.priority?.toLowerCase()}`}>
                    {patient.priority}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        {filtered.length === 0 && (
          <div className="patient-list-page__empty">Sonuç bulunamadı</div>
        )}
      </div>

      <div className="patient-list-page__footer">
        Toplam {filtered.length} hasta
      </div>
    </div>
  );
}
