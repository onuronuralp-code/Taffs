import { useNavigate } from 'react-router-dom';
import { useDispatch } from 'react-redux';
import { useGetRiskySessionsQuery, useRefreshRiskySessionsMutation } from '../../store/api/apiSlice';
import { setSelectedConversation } from '../../store/slices/uiSlice';
import Button from '../../components/common/Button';
import { FiAlertTriangle, FiRefreshCw, FiMessageSquare, FiCheckCircle } from 'react-icons/fi';
import './RiskyRecordsPage.css';

export default function RiskyRecordsPage() {
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const { data: riskySessions, isLoading, refetch } = useGetRiskySessionsQuery();
  const [refreshRisky, { isLoading: isRefreshing }] = useRefreshRiskySessionsMutation();

  const handleGoToChat = (sessionId) => {
    dispatch(setSelectedConversation(sessionId));
    navigate('/konusmalar');
  };

  const handleRefresh = async () => {
    try {
      await refreshRisky(24).unwrap();
      refetch();
    } catch (err) {
      console.error('Risk yenileme hatası:', err);
    }
  };

  if (isLoading) {
    return (
      <div className="risky-records-page">
        <div className="risky-records-empty">
          <div className="loading-spinner"></div>
          <span>Riskli kayıtlar taranıyor...</span>
        </div>
      </div>
    );
  }

  const items = Array.isArray(riskySessions) ? riskySessions : [];

  return (
    <div className="risky-records-page">
      <div className="risky-records-page__header">
        <div>
          <h1 className="risky-records-page__title">Riskli Kayıtlar</h1>
          <p className="risky-records-page__subtitle">
            Kayıp riski taşıyan veya SLA gecikmesi yaşayan hasta oturumları ({items.length})
          </p>
        </div>
        <Button
          variant="outline"
          size="sm"
          icon={<FiRefreshCw className={isRefreshing ? 'spin' : ''} />}
          disabled={isRefreshing}
          onClick={handleRefresh}
        >
          {isRefreshing ? 'Taranıyor...' : 'Riskleri Yeniden Hesapla'}
        </Button>
      </div>

      {items.length === 0 ? (
        <div className="risky-records-empty">
          <FiCheckCircle size={48} color="var(--color-success)" />
          <h2>Riskli Kayıt Yok</h2>
          <p>Tüm hasta kayıtları SLA kurallarına uygun ilerliyor.</p>
        </div>
      ) : (
        <div className="risky-records-page__content">
          {items.map((session) => {
            const riskLevel = session.loss_risk_level || 'HIGH';
            const badgeClass =
              riskLevel === 'CRITICAL'
                ? 'risky-badge--critical'
                : riskLevel === 'HIGH'
                ? 'risky-badge--high'
                : 'risky-badge--medium';

            // Parse reasons if array or JSON string
            let reasons = [];
            if (Array.isArray(session.loss_risk_reasons)) {
              reasons = session.loss_risk_reasons;
            } else if (typeof session.loss_risk_reasons === 'string') {
              try {
                reasons = JSON.parse(session.loss_risk_reasons);
              } catch {
                reasons = [session.loss_risk_reasons];
              }
            }

            return (
              <div className="risky-card" key={session.session_id}>
                <div className="risky-card__main">
                  <div className="risky-card__title-row">
                    <span className="risky-card__patient">{session.phone || 'Bilinmeyen Hasta'}</span>
                    <span className={`risky-badge ${badgeClass}`}>{riskLevel} RİSK</span>
                    <span style={{ fontSize: '12px', color: 'var(--color-gray-500)' }}>
                      Kategori: <strong>{session.category || '—'}</strong>
                    </span>
                  </div>

                  <div style={{ fontSize: '13px', color: 'var(--color-gray-600)' }}>
                    Aşama: <strong>{session.journey_stage || '—'}</strong> &bull; Durum: <strong>{session.state || '—'}</strong>
                  </div>

                  {reasons.length > 0 && (
                    <div className="risky-card__reasons">
                      {reasons.map((r, idx) => (
                        <span key={idx} className="risky-reason-tag">
                          ⚠️ {r}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                <div>
                  <Button
                    variant="primary"
                    size="sm"
                    icon={<FiMessageSquare />}
                    onClick={() => handleGoToChat(session.session_id)}
                  >
                    Müdahale Et
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
