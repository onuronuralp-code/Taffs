import { NavLink, Outlet } from 'react-router-dom';
import { useState } from 'react';
import { useSendMessageMutation, useGetConversationsQuery } from '../store/api/apiSlice';
import {
  FiHome, FiMessageSquare, FiFileText, FiClock,
  FiAlertTriangle, FiUsers, FiCalendar, FiBarChart2,
  FiSettings, FiBell, FiChevronDown,
} from 'react-icons/fi';
import './MainLayout.css';

const navItems = [
  { path: '/', label: 'Gösterge Paneli', icon: FiHome },
  { path: '/konusmalar', label: 'Konuşmalar', icon: FiMessageSquare },
  { path: '/acik-kayitlar', label: 'Açık Kayıtlar', icon: FiFileText },
  { path: '/doktor-bekleyen', label: 'Doktor Bekleyen', icon: FiClock },
  { path: '/riskli-kayitlar', label: 'Riskli Kayıtlar', icon: FiAlertTriangle },
  { path: '/hasta-listesi', label: 'Hasta Listesi', icon: FiUsers },
  { path: '/randevular', label: 'Randevular', icon: FiCalendar },
  { path: '/raporlar', label: 'Raporlar', icon: FiBarChart2 },
  { path: '/ayarlar', label: 'Ayarlar', icon: FiSettings },
];

export default function MainLayout() {
  const [showUserMenu, setShowUserMenu] = useState(false);
  const [demoMessage, setDemoMessage] = useState('');
  const [sendMessage] = useSendMessageMutation();
  const { data: conversations } = useGetConversationsQuery();

  const handleDemoSubmit = async (e) => {
    e.preventDefault();
    if (!demoMessage.trim()) return;
    try {
      const msgText = demoMessage;
      setDemoMessage('');
      
      const phone = "5551234567";
      // Find an existing conversation for this phone
      const activeConv = conversations?.find(c => c.patientId === phone || c.phone === phone);
      const payload = { message: msgText, phone };
      if (activeConv) {
         payload.conversationId = activeConv.id;
      }

      // Hızlı görünüm (optimistic update) için event fırlatıyoruz
      window.dispatchEvent(new CustomEvent('demoMessageSent', { detail: msgText }));
      
      await sendMessage(payload).unwrap();
    } catch (error) {
      console.error('Demo mesaj hatası:', error);
      alert('Mesaj gönderilirken hata oluştu.');
    }
  };

  return (
    <div className="layout">
      {/* ===== TOP NAVBAR ===== */}
      <header className="navbar">
        <div className="navbar__brand">
          <div className="navbar__logo">
            <svg width="24" height="24" viewBox="0 0 32 32" fill="none">
              <rect width="32" height="32" rx="8" fill="#3B82F6"/>
              <path d="M16 6C12 6 9 9 9 13C9 17 11 19 13 21C14 22 15 23 15 25H17C17 23 18 22 19 21C21 19 23 17 23 13C23 9 20 6 16 6Z" fill="white"/>
            </svg>
          </div>
          <h1 className="navbar__title">Dental Clinic</h1>
        </div>

        {/* DEMO PATIENT INPUT */}
        <div className="navbar__demo">
          <form className="navbar__demo-form" onSubmit={handleDemoSubmit}>
            <span className="navbar__demo-badge">🧪 Demo</span>
            <input
              type="text"
              className="navbar__demo-input"
              placeholder="Hasta WhatsApp'tan yazıyormuş gibi..."
              value={demoMessage}
              onChange={(e) => setDemoMessage(e.target.value)}
            />
            <button type="submit" className="navbar__demo-btn">
              Gönder
            </button>
          </form>
        </div>

        <div className="navbar__actions">
          <button className="navbar__notification" id="notification-bell">
            <FiBell />
            <span className="navbar__notification-dot"></span>
          </button>

          <div className="navbar__user" onClick={() => setShowUserMenu(!showUserMenu)}>
            <span className="navbar__user-name">Admin User</span>
            <FiChevronDown className={`navbar__user-chevron ${showUserMenu ? 'navbar__user-chevron--open' : ''}`} />

            {showUserMenu && (
              <div className="navbar__user-menu">
                <button className="navbar__user-menu-item">Profil</button>
                <button className="navbar__user-menu-item">Çıkış Yap</button>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* ===== MAIN CONTENT ===== */}
      <div className="layout__body">
        {/* ===== LEFT SIDEBAR ===== */}
        <aside className="sidebar">
          <div className="sidebar__label">Menü</div>
          <nav className="sidebar__nav">
            {navItems.map((item) => (
              <NavLink
                key={item.path}
                to={item.path}
                className={({ isActive }) =>
                  `sidebar__link ${isActive ? 'sidebar__link--active' : ''}`
                }
                end={item.path === '/'}
              >
                <item.icon className="sidebar__link-icon" />
                <span className="sidebar__link-label">{item.label}</span>
              </NavLink>
            ))}
          </nav>
        </aside>

        {/* ===== PAGE CONTENT ===== */}
        <main className="layout__content">
          <Outlet />
        </main>
      </div>

      {/* ===== FOOTER ===== */}
      <footer className="footer">
        <div className="footer__left">
          <span className="footer__status-dot"></span>
          <span>Sistem Aktif</span>
          <span className="footer__separator">·</span>
          <span className="footer__sync">
            <FiClock size={11} />
            Son Senkronizasyon: 2 dakika önce
          </span>
        </div>
        <div className="footer__right">
          © 2024 Dental Clinic · Tüm hakları saklıdır
        </div>
      </footer>
    </div>
  );
}
