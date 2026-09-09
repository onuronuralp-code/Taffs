import {
  useGetDashboardStatsQuery,
  useGetBankoConversionMetricsQuery,
  useGetRiskySessionsQuery,
  useGetSessionsQuery,
} from '../../store/api/apiSlice';
import Button from '../../components/common/Button';
import { formatDistanceToNow } from 'date-fns';
import { tr } from 'date-fns/locale';
import {
  FiDownload, FiBarChart2, FiPieChart, FiUsers, FiMessageSquare,
  FiCalendar, FiAlertTriangle, FiUserPlus, FiCheckCircle, FiClock,
  FiActivity,
} from 'react-icons/fi';
import './ReportsPage.css';

const iconMap = {
  appointment: FiCalendar,
  message: FiMessageSquare,
  alert: FiAlertTriangle,
  patient: FiUserPlus,
  treatment: FiCheckCircle,
};

const iconColorMap = {
  appointment: 'var(--color-primary)',
  message: 'var(--color-success)',
  alert: 'var(--color-danger)',
  patient: 'var(--channel-instagram)',
  treatment: 'var(--color-info)',
};

export default function ReportsPage() {
  const { data: stats, isLoading: isStatsLoading } = useGetDashboardStatsQuery();
  const { data: conversionData, isLoading: isConversionLoading } = useGetBankoConversionMetricsQuery();
  const { data: riskySessions } = useGetRiskySessionsQuery();
  const { data: sessions } = useGetSessionsQuery();

  const handleExportCSV = () => {
    window.open('/api/export/conversations.csv', '_blank');
  };

  if (isStatsLoading || isConversionLoading) {
    return (
      <div className="reports-page">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%', gap: '10px' }}>
          <div className="loading-spinner"></div>
          <span>Rapor ve klinik verileri yükleniyor...</span>
        </div>
      </div>
    );
  }

  const openCount = sessions
    ? sessions.filter((s) => s.state !== 'closed' && s.state !== 'booked').length
    : (stats?.openConversations || 0);
  const riskyCount = riskySessions?.length || 0;
  const followUpCount = sessions
    ? sessions.filter((s) => s.journey_stage === 'FOLLOW_UP_REQUIRED').length
    : 0;

  const statCards = [
    { label: 'Toplam Hasta', value: stats?.totalPatients || 0, icon: FiUsers, color: 'var(--color-primary)', bg: 'var(--color-primary-50)' },
    { label: 'Bugünkü Randevu', value: stats?.todayAppointments || 0, icon: FiCalendar, color: 'var(--color-success)', bg: 'var(--color-success-light)' },
    { label: 'Açık Konuşmalar', value: openCount, icon: FiMessageSquare, color: 'var(--channel-instagram)', bg: '#FDF2F8' },
    { label: 'Riskli Hastalar', value: riskyCount, icon: FiAlertTriangle, color: 'var(--color-gray-600)', bg: 'var(--color-gray-100)' },
    { label: 'Haftalık Yeni Hasta', value: stats?.weeklyNewPatients || 0, icon: FiUserPlus, color: 'var(--channel-phone)', bg: '#EEF2FF' },
    { label: 'Tamamlanan Tedavi', value: stats?.completedTreatments || 0, icon: FiCheckCircle, color: 'var(--color-success-dark)', bg: 'var(--color-success-light)' },
    { label: 'Bekleyen Takip', value: followUpCount, icon: FiClock, color: 'var(--color-gray-600)', bg: 'var(--color-gray-100)' },
  ];

  const maxAppointment = Math.max(...(stats?.weeklyAppointments?.map((d) => d.count) || [0]), 1);
  const staffConversions = conversionData?.items || [];
  const treatments = stats?.treatmentDistribution || [];
  const recentActivities = stats?.recentActivity || [];

  return (
    <div className="reports-page">
      {/* Header */}
      <div className="reports-page__header">
        <div>
          <h1 className="reports-page__title">Raporlar & Analitik</h1>
          <p className="reports-page__subtitle">
            Klinik göstergeleri, randevu grafikleri, personel dönüşüm oranları ve tedavi dağılımı
          </p>
        </div>
        <Button variant="primary" icon={<FiDownload />} onClick={handleExportCSV}>
          Konuşmaları CSV Olarak İndir
        </Button>
      </div>

      {/* Operasyonel Özet Kartları (Gösterge Paneli Verileri) */}
      <div className="reports-stats">
        {statCards.map((card, i) => (
          <div className="stat-card" key={i}>
            <div className="stat-card__icon" style={{ backgroundColor: card.bg, color: card.color }}>
              <card.icon size={20} />
            </div>
            <div className="stat-card__info">
              <span className="stat-card__value">{card.value}</span>
              <span className="stat-card__label">{card.label}</span>
            </div>
          </div>
        ))}
      </div>

      {/* Ana Veri ve Grafik Grid'i */}
      <div className="reports-page__grid">
        {/* 1. Haftalık Randevular Çubuk Grafiği */}
        <div className="reports-card">
          <h3 className="reports-card__title">
            <FiCalendar color="var(--color-primary)" /> Haftalık Randevular
          </h3>
          {stats?.weeklyAppointments && stats.weeklyAppointments.length > 0 ? (
            <div className="reports-chart">
              {stats.weeklyAppointments.map((day, i) => (
                <div className="chart-bar" key={i}>
                  <div className="chart-bar__fill-wrapper">
                    <div
                      className="chart-bar__fill"
                      style={{
                        height: `${(day.count / maxAppointment) * 100}%`,
                      }}
                    ></div>
                  </div>
                  <span className="chart-bar__value">{day.count}</span>
                  <span className="chart-bar__label">{day.day}</span>
                </div>
              ))}
            </div>
          ) : (
            <p style={{ color: 'var(--color-gray-400)', fontSize: '13px' }}>Haftalık randevu verisi bulunamadı.</p>
          )}
        </div>

        {/* 2. Tedavi Dağılımı */}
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
                    <strong>{t.count} hasta ({t.percentage || 0}%)</strong>
                  </div>
                  <div className="reports-progress-bar">
                    <div
                      className="reports-progress-fill"
                      style={{
                        width: `${t.percentage || Math.min(100, Math.max(10, (t.count / Math.max(...treatments.map((x) => x.count), 1)) * 100))}%`,
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* 3. Personel / Banko Dönüşüm Performansı */}
        <div className="reports-card">
          <h3 className="reports-card__title">
            <FiUsers color="var(--color-success)" /> Banko Dönüşüm Performansı
          </h3>
          {staffConversions.length === 0 ? (
            <p style={{ color: 'var(--color-gray-400)', fontSize: '13px' }}>Henüz kaydedilmiş randevu dönüşümü yok.</p>
          ) : (
            <div className="reports-table-wrapper">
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
            </div>
          )}
        </div>

        {/* 4. Son Aktiviteler */}
        <div className="reports-card">
          <h3 className="reports-card__title">
            <FiClock color="var(--color-info)" /> Son Aktiviteler
          </h3>
          {recentActivities.length === 0 ? (
            <p style={{ color: 'var(--color-gray-400)', fontSize: '13px' }}>Yakın zamanda kaydedilmiş aktivite yok.</p>
          ) : (
            <div className="reports-activity-list">
              {recentActivities.map((activity) => {
                const Icon = iconMap[activity.type] || FiActivity;
                const color = iconColorMap[activity.type] || 'var(--color-gray-500)';
                let timeStr;
                try {
                  timeStr = formatDistanceToNow(new Date(activity.time), { addSuffix: true, locale: tr });
                } catch {
                  timeStr = '';
                }

                return (
                  <div className="activity-item" key={activity.id}>
                    <div className="activity-item__icon" style={{ color }}>
                      <Icon size={16} />
                    </div>
                    <div className="activity-item__content">
                      <p className="activity-item__message">{activity.message}</p>
                      <span className="activity-item__time">{timeStr}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
