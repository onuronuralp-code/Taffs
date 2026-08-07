import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useState, useRef } from 'react';
import { useSelector, useDispatch } from 'react-redux';
import { useSendMessageMutation, useGetConversationsQuery } from '../store/api/apiSlice';
import { logout } from '../store/slices/authSlice';
import {
  FiHome, FiMessageSquare, FiFileText, FiClock,
  FiAlertTriangle, FiUsers, FiCalendar, FiBarChart2,
  FiSettings, FiBell, FiChevronDown, FiPaperclip, FiX, FiImage,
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
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const user = useSelector((state) => state.auth?.user);

  const [showUserMenu, setShowUserMenu] = useState(false);
  const [demoMessage, setDemoMessage] = useState('');
  const [demoFiles, setDemoFiles] = useState([]);
  const demoFileInputRef = useRef(null);
  const [sendMessage] = useSendMessageMutation();
  const { data: conversations } = useGetConversationsQuery();

  const handleLogout = () => {
    dispatch(logout());
    navigate('/login');
  };

  const handleDemoFileSelect = (e) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;

    files.forEach((file) => {
      const reader = new FileReader();
      reader.onload = (ev) => {
        setDemoFiles((prev) => [
          ...prev,
          {
            id: Date.now() + '-' + Math.random().toString(36).slice(2, 8),
            name: file.name,
            type: file.type,
            size: file.size,
            dataUrl: ev.target.result,
          },
        ]);
      };
      reader.readAsDataURL(file);
    });

    // Reset so the same file can be re-selected
    if (demoFileInputRef.current) demoFileInputRef.current.value = '';
  };

  const removeDemoFile = (fileId) => {
    setDemoFiles((prev) => prev.filter((f) => f.id !== fileId));
  };

  const handleDemoSubmit = async (e) => {
    e.preventDefault();
    if (!demoMessage.trim() && demoFiles.length === 0) return;
    try {
      const msgText = demoMessage;
      const attachments = [...demoFiles];
      setDemoMessage('');
      setDemoFiles([]);
      
      const phone = "5551234567";
      // Find an existing conversation for this phone
      const activeConv = conversations?.find(c => c.patientId === phone || c.phone === phone);
      const payload = { message: msgText, phone };
      if (activeConv) {
         payload.conversationId = activeConv.id;
      }

      // Hızlı görünüm (optimistic update) için event fırlatıyoruz
      window.dispatchEvent(new CustomEvent('demoMessageSent', {
        detail: { text: msgText, attachments },
      }));
      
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

            {/* File previews */}
            {demoFiles.length > 0 && (
              <div className="navbar__demo-previews">
                {demoFiles.map((f) => (
                  <div key={f.id} className="navbar__demo-preview-item">
                    {f.type.startsWith('image/') ? (
                      <img src={f.dataUrl} alt={f.name} className="navbar__demo-preview-img" />
                    ) : (
                      <span className="navbar__demo-preview-file">
                        <FiFileText size={14} />
                        <span className="navbar__demo-preview-name">{f.name}</span>
                      </span>
                    )}
                    <button
                      type="button"
                      className="navbar__demo-preview-remove"
                      onClick={() => removeDemoFile(f.id)}
                    >
                      <FiX size={12} />
                    </button>
                  </div>
                ))}
              </div>
            )}

            <input
              type="text"
              className="navbar__demo-input"
              placeholder="Hasta WhatsApp'tan yazıyormuş gibi..."
              value={demoMessage}
              onChange={(e) => setDemoMessage(e.target.value)}
            />

            {/* Hidden file input */}
            <input
              ref={demoFileInputRef}
              type="file"
              multiple
              accept="image/*,.pdf,.doc,.docx,.xls,.xlsx,.txt"
              style={{ display: 'none' }}
              onChange={handleDemoFileSelect}
            />

            {/* Attachment button */}
            <button
              type="button"
              className="navbar__demo-attach-btn"
              onClick={() => demoFileInputRef.current?.click()}
              title="Dosya / görsel ekle"
            >
              <FiPaperclip size={16} />
            </button>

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
            <span className="navbar__user-name">{user?.name || 'Admin User'}</span>
            <FiChevronDown className={`navbar__user-chevron ${showUserMenu ? 'navbar__user-chevron--open' : ''}`} />

            {showUserMenu && (
              <div className="navbar__user-menu">
                <button className="navbar__user-menu-item" onClick={handleLogout}>Çıkış Yap</button>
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
