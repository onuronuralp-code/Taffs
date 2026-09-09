import { useState } from 'react';
import { useGetPatientsQuery } from '../../store/api/apiSlice';
import SearchInput from '../../components/common/SearchInput';
import './PatientListPage.css';

export default function PatientListPage() {
  const { data: patients, isLoading } = useGetPatientsQuery();
  const [search, setSearch] = useState('');

  const filtered = (patients || []).filter((p) => {
    const matchSearch = p.name.toLowerCase().includes(search.toLowerCase()) ||
      p.phone.includes(search) || p.email.toLowerCase().includes(search.toLowerCase());
    return matchSearch;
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
      </div>

      <div className="patient-list-page__table-wrapper">
        <table className="patient-table">
          <thead>
            <tr>
              <th>Hasta Adı</th>
              <th>Telefon</th>
              <th>E-posta</th>
              <th>İşlem</th>
              <th>Son Ziyaret</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((patient) => (
              <tr key={patient.id} className="patient-table__row">
                <td>
                  <div className="patient-table__name">
                    <div className="patient-table__avatar">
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
                <td className="patient-table__cell">
                  {patient.treatments?.length > 0 
                    ? patient.treatments.join(', ') 
                    : (patient.tempTreatment || '—')}
                </td>
                <td className="patient-table__cell">{patient.lastVisit || '—'}</td>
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
