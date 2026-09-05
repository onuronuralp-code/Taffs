import { useGetDashboardStatsQuery, useGetBankoConversionMetricsQuery } from '../../store/api/apiSlice';
import Button from '../../components/common/Button';
import { FiDownload, FiBarChart2, FiPieChart, FiUsers, FiMessageSquare } from 'react-icons/fi';
import './ReportsPage.css';

export default function ReportsPage() {
  const { data: stats, isLoading: isStatsLoading } = useGetDashboardStatsQuery();
  const { data: conversionData, isLoading: isConversionLoading } = useGetBankoConversionMetricsQuery();

  const handleExportCSV = () => {
    // Direct link to the CSV export endpoint
    window.open('/api/export/conversations.csv', '_blank');
  };

  if (isStatsLoading || isConversionLoading) {
    return (
      <div className="reports-page">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%', gap: '10px' }}>
          <div className="loading-spinner"></div>
          <span>Rapor verileri hesaplanıyor...</span>
        </div>
      </div>
    );
  }

  const staffConversions = conversionData?.items || [];
  const treatments = stats?.treatmentDistribution || [];

  return (
    <div className="reports-page">
      <div className="reports-page__header">
        <div>
          <h1 className="reports-page__title">Raporlar & Analitik</h1>
          <p className="reports-page__subtitle">Operasyonel veriler, klinik tedavi dağılımları ve dönüşüm oranları</p>
        </div>
        <Button variant="primary" icon={<FiDownload />} onClick={handleExportCSV}>
          Konuşmaları CSV Olarak İndir
        </Button>
      </div>

      <div className="reports-page__grid">
        {/* Tedavi Dağılımı */}
        <div className="reports-card">
          <h3 className="reports-card__title">
            <FiPieChart color="var(--color-primary)" /> Tedavi Dağılımı
          </h3>
          {treatments.length === 0 ? (
            <p style={{ color: 'var(--color-gray-400)', fontSize: '13px' }}>Kayıtlı tedavi verisi henüz yok.</p>
          ) : (
            <div>
              {treatments.map((t, idx) => (
                <div key={idx} className="reports-progress-item">
                  <div className="reports-progress-header">
                    <span>{t.name}</span>
                    <strong>{t.count} hasta</strong>
                  </div>
                  <div className="reports-progress-bar">
                    <div
                      className="reports-progress-fill"
                      style={{
                        width: `${Math.min(100, Math.max(15, (t.count / Math.max(...treatments.map((x) => x.count), 1)) * 100))}%`,
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Personel / Banko Dönüşüm Metrikleri */}
        <div className="reports-card">
          <h3 className="reports-card__title">
            <FiUsers color="var(--color-success)" /> Banko Dönüşüm Performansı
          </h3>
          {staffConversions.length === 0 ? (
            <p style={{ color: 'var(--color-gray-400)', fontSize: '13px' }}>Henüz kaydedilmiş randevu dönüşümü yok.</p>
          ) : (
            <table className="reports-table">
              <thead>
                <tr>
                  <th>Personel</th>
                  <th>Görüşme</th>
                  <th>Randevuya Dönüşen</th>
                  <th>Dönüşüm Oranı</th>
                </tr>
              </thead>
              <tbody>
                {staffConversions.map((staff, idx) => (
                  <tr key={idx}>
                    <td>
                      <strong>{staff.user_name || `Personel #${staff.user_id}`}</strong>
                    </td>
                    <td>{staff.total_handled || 0}</td>
                    <td style={{ color: 'var(--color-success)', fontWeight: 'bold' }}>{staff.converted_count || 0}</td>
                    <td>
                      <span style={{ fontWeight: 'bold' }}>
                        {staff.conversion_rate ? `${(staff.conversion_rate * 100).toFixed(1)}%` : '—'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}
