import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useDispatch } from 'react-redux';
import { useGetSessionsQuery } from '../../store/api/apiSlice';
import { setSelectedConversation } from '../../store/slices/uiSlice';
import SearchInput from '../../components/common/SearchInput';
import Button from '../../components/common/Button';
import { FiFileText, FiMessageSquare, FiClock, FiAlertCircle, FiCheckCircle } from 'react-icons/fi';
import './OpenRecordsPage.css';

export default function OpenRecordsPage() {
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const { data: sessions, isLoading, refetch } = useGetSessionsQuery();
  const [activeTab, setActiveTab] = useState('all');
  const [search, setSearch] = useState('');

  const handleGoToChat = (sessionId) => {
    dispatch(setSelectedConversation(sessionId));
    navigate('/konusmalar');
  };

  const getStatusBadge = (state) => {
    switch (state) {
      case 'queue':
        return <span className="open-records-badge open-records-badge--queue">Kuyrukta</span>;
      case 'waiting_for_customer':
        return <span className="open-records-badge open-records-badge--waiting_customer">Müşteri Bekleniyor</span>;
      case 'ready_for_banko_reply':
        return <span className="open-records-badge open-records-badge--banko">Banko Yanıtı Hazır</span>;
      case 'waiting_for_doc_review':
        return <span className="open-records-badge open-records-badge--doc">Doktor Onayı</span>;
      default:
        return <span className="open-records-badge open-records-badge--default">{state || 'Açık'}</span>;
    }
  };

  const filteredSessions = (sessions || []).filter((s) => {
    // Exclude closed / booked sessions from open records view unless specified
    const isClosed = s.state === 'closed' || s.state === 'booked';
    if (isClosed && activeTab !== 'closed') return false;

    if (activeTab === 'queue' && s.state !== 'queue') return false;
    if (activeTab === 'waiting_for_customer' && s.state !== 'waiting_for_customer') return false;
    if (activeTab === 'ready_for_banko_reply' && s.state !== 'ready_for_banko_reply') return false;

    if (search.trim()) {
      const q = search.toLowerCase();
      const matchPhone = (s.phone || '').toLowerCase().includes(q);
      const matchCategory = (s.category || '').toLowerCase().includes(q);
      const matchReason = (s.route_reason || '').toLowerCase().includes(q);
      const matchSession = (s.session_id || '').toLowerCase().includes(q);
      return matchPhone || matchCategory || matchReason || matchSession;
    }

    return true;
  });

  if (isLoading) {
    return (
      <div className="open-records-page">
        <div className="open-records-empty">
          <div className="loading-spinner"></div>
          <span>Kayıtlar yükleniyor...</span>
        </div>
      </div>
    );
  }

  return (
    <div className="open-records-page">
      <div className="open-records-page__header">
        <div>
          <h1 className="open-records-page__title">Açık Kayıtlar</h1>
          <p className="open-records-page__subtitle">
            Yanıt bekleyen ve işlem gerektiren tüm operasyonel oturumlar ({filteredSessions.length})
          </p>
        </div>
        <Button variant="outline" size="sm" icon={<FiClock />} onClick={() => refetch()}>
          Yenile
        </Button>
      </div>

      <div className="open-records-page__toolbar">
        <div className="open-records-page__search">
          <SearchInput value={search} onChange={setSearch} placeholder="Telefon, kategori veya oturum ara..." />
        </div>
        <div className="open-records-page__tabs">
          <button
            className={`open-records-tab ${activeTab === 'all' ? 'open-records-tab--active' : ''}`}
            onClick={() => setActiveTab('all')}
          >
            Tüm Açık Kayıtlar
          </button>
          <button
            className={`open-records-tab ${activeTab === 'ready_for_banko_reply' ? 'open-records-tab--active' : ''}`}
            onClick={() => setActiveTab('ready_for_banko_reply')}
          >
            Banko Yanıtı Bekleyen
          </button>
          <button
            className={`open-records-tab ${activeTab === 'queue' ? 'open-records-tab--active' : ''}`}
            onClick={() => setActiveTab('queue')}
          >
            Kuyrukta
          </button>
          <button
            className={`open-records-tab ${activeTab === 'waiting_for_customer' ? 'open-records-tab--active' : ''}`}
            onClick={() => setActiveTab('waiting_for_customer')}
          >
            Müşteri Bekleniyor
          </button>
        </div>
      </div>

      <div className="open-records-page__table-wrapper">
        {filteredSessions.length === 0 ? (
          <div className="open-records-empty">
            <FiCheckCircle size={40} />
            <h3>Açık kayıt bulunamadı</h3>
            <p>Seçili filtreye uyan kayıt bulunmuyor.</p>
          </div>
        ) : (
          <table className="open-records-table">
            <thead>
              <tr>
                <th>Hasta / Telefon</th>
                <th>Kategori</th>
                <th>Durum</th>
                <th>Aşama</th>
                <th>Sahiplik</th>
                <th>Aciliyet</th>
                <th>Aksiyon</th>
              </tr>
            </thead>
            <tbody>
              {filteredSessions.map((session) => (
                <tr key={session.session_id}>
                  <td>
                    <strong>{session.phone || 'Bilinmeyen Numara'}</strong>
                    <div style={{ fontSize: '11px', color: 'var(--color-gray-400)', fontFamily: 'monospace' }}>
                      {session.session_id.substring(0, 8)}...
                    </div>
                  </td>
                  <td>
                    <span style={{ fontWeight: 500 }}>{session.category || '—'}</span>
                  </td>
                  <td>{getStatusBadge(session.state)}</td>
                  <td>
                    <span style={{ fontSize: '12px', color: 'var(--color-gray-600)' }}>
                      {session.journey_stage || '—'}
                    </span>
                  </td>
                  <td>
                    {session.assigned_user_id ? (
                      <span style={{ color: 'var(--color-primary)', fontWeight: 500 }}>
                        Personel #{session.assigned_user_id}
                      </span>
                    ) : (
                      <span style={{ color: 'var(--color-gray-400)', fontStyle: 'italic' }}>
                        Banko yanıtı bekliyor
                      </span>
                    )}
                  </td>
                  <td>
                    {session.clinical_urgency === 'HIGH' ? (
                      <span style={{ color: 'var(--color-danger)', fontWeight: 'bold' }}>Yüksek</span>
                    ) : session.clinical_urgency === 'MEDIUM' ? (
                      <span style={{ color: 'var(--color-warning-dark)' }}>Orta</span>
                    ) : (
                      <span style={{ color: 'var(--color-gray-500)' }}>Normal</span>
                    )}
                  </td>
                  <td>
                    <Button
                      size="sm"
                      variant="primary"
                      icon={<FiMessageSquare />}
                      onClick={() => handleGoToChat(session.session_id)}
                    >
                      Sohbete Git
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
