import {
  useGetDashboardStatsQuery,
  useGetRiskySessionsQuery,
  useGetSessionsQuery,
} from '../../store/api/apiSlice';
import { formatDistanceToNow } from 'date-fns';
import { tr } from 'date-fns/locale';
import {
  FiUsers, FiCalendar, FiMessageSquare, FiAlertTriangle,
  FiUserPlus, FiDollarSign, FiCheckCircle, FiClock,
  FiActivity,
} from 'react-icons/fi';
import './DashboardPage.css';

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

export default function DashboardPage() {
  const { data: stats, isLoading, error } = useGetDashboardStatsQuery();
  const { data: riskySessions } = useGetRiskySessionsQuery();
  const { data: sessions } = useGetSessionsQuery();

  if (isLoading) {
    return (
      <div className="dashboard">
        <div className="dashboard__loading">
          <div className="loading-spinner"></div>
          <span>Yükleniyor...</span>
        </div>
      </div>
    );
  }

  if (error || !stats) {
    return (
      <div className="dashboard">
        <div className="dashboard__error" style={{ textAlign: 'center', padding: '3rem' }}>
          <FiAlertTriangle size={48} color="var(--color-danger)" style={{ marginBottom: '1rem' }} />
          <h2>Gösterge Paneli Yüklenemedi</h2>
          <p>Veriler alınırken bir hata oluştu. Lütfen arka ucun (backend) çalıştığından emin olun.</p>
        </div>
      </div>
    );
  }

  const openCount = sessions
    ? sessions.filter((s) => s.state !== 'closed' && s.state !== 'booked').length
    : (stats.openConversations || 0);
  const riskyCount = riskySessions?.length || 0;
  const followUpCount = sessions
    ? sessions.filter((s) => s.journey_stage === 'FOLLOW_UP_REQUIRED').length
    : 0;

  const statCards = [
    { label: 'Toplam Hasta', value: stats.totalPatients, icon: FiUsers, color: 'var(--color-primary)', bg: 'var(--color-primary-50)' },
    { label: 'Bugünkü Randevu', value: stats.todayAppointments, icon: FiCalendar, color: 'var(--color-success)', bg: 'var(--color-success-light)' },
    { label: 'Açık Konuşmalar', value: openCount, icon: FiMessageSquare, color: 'var(--channel-instagram)', bg: '#FDF2F8' },
    { label: 'Riskli Hastalar', value: riskyCount, icon: FiAlertTriangle, color: 'var(--color-danger)', bg: 'var(--color-danger-light)' },
    { label: 'Haftalık Yeni Hasta', value: stats.weeklyNewPatients, icon: FiUserPlus, color: 'var(--channel-phone)', bg: '#EEF2FF' },
    { label: 'Tamamlanan Tedavi', value: stats.completedTreatments, icon: FiCheckCircle, color: 'var(--color-success-dark)', bg: 'var(--color-success-light)' },
    { label: 'Bekleyen Takip', value: followUpCount, icon: FiClock, color: 'var(--color-gray-600)', bg: 'var(--color-gray-100)' },
  ];

  const maxAppointment = Math.max(...(stats.weeklyAppointments?.map((d) => d.count) || [0]), 1);

  return (
    <div className="dashboard">
      <div className="dashboard__header">
        <h1 className="dashboard__title">Gösterge Paneli</h1>
        <p className="dashboard__subtitle">Dental Clinic genel bakış</p>
      </div>

      {/* Stat Cards */}
      <div className="dashboard__stats">
        {statCards.map((card, i) => (
          <div className="stat-card" key={i} style={{ animationDelay: `${i * 50}ms` }}>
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

      <div className="dashboard__grid">
        {/* Weekly Appointments Chart */}
        <div className="dashboard__card">
          <div className="dashboard__card-header">
            <h3 className="dashboard__card-title">
              <FiCalendar /> Haftalık Randevular
            </h3>
          </div>
          <div className="dashboard__chart">
            {stats.weeklyAppointments.map((day, i) => (
              <div className="chart-bar" key={i}>
                <div className="chart-bar__fill-wrapper">
                  <div
                    className="chart-bar__fill"
                    style={{
                      height: `${(day.count / maxAppointment) * 100}%`,
                      animationDelay: `${i * 100}ms`,
                    }}
                  ></div>
                </div>
                <span className="chart-bar__value">{day.count}</span>
                <span className="chart-bar__label">{day.day}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Treatment Distribution */}
        <div className="dashboard__card">
          <div className="dashboard__card-header">
            <h3 className="dashboard__card-title">
              <FiActivity /> Tedavi Dağılımı
            </h3>
          </div>
          <div className="dashboard__distribution">
            {stats.treatmentDistribution.map((item, i) => (
              <div className="distribution-row" key={i}>
                <div className="distribution-row__info">
                  <span className="distribution-row__name">{item.name}</span>
                  <span className="distribution-row__count">{item.count}</span>
                </div>
                <div className="distribution-row__bar-bg">
                  <div
                    className="distribution-row__bar"
                    style={{
                      width: `${item.percentage}%`,
                      animationDelay: `${i * 80}ms`,
                    }}
                  ></div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Recent Activity */}
        <div className="dashboard__card dashboard__card--full">
          <div className="dashboard__card-header">
            <h3 className="dashboard__card-title">
              <FiClock /> Son Aktiviteler
            </h3>
          </div>
          <div className="dashboard__activity">
            {stats.recentActivity.map((activity) => {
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
        </div>
      </div>
    </div>
  );
}
