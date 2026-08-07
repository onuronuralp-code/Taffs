import { useState } from 'react';
import { useDispatch } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { setCredentials } from '../../store/slices/authSlice';
import { useLoginUserMutation, useRegisterUserMutation } from '../../store/api/apiSlice';
import {
  FiMail, FiLock, FiUser, FiHome, FiEye, FiEyeOff,
  FiCheckCircle, FiShield, FiCpu, FiMessageSquare, FiArrowRight
} from 'react-icons/fi';
import './AuthPage.css';

export default function AuthPage() {
  const dispatch = useDispatch();
  const navigate = useNavigate();

  const [activeTab, setActiveTab] = useState('login'); // 'login' | 'signup'
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  // Login state
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(true);

  // Signup state
  const [signupName, setSignupName] = useState('');
  const [signupClinic, setSignupClinic] = useState('');
  const [signupRole, setSignupRole] = useState('manager');
  const [signupEmail, setSignupEmail] = useState('');
  const [signupPassword, setSignupPassword] = useState('');
  const [signupConfirmPassword, setSignupConfirmPassword] = useState('');
  const [termsAccepted, setTermsAccepted] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');

  const [loginUser, { isLoading: isLoginLoading }] = useLoginUserMutation();
  const [registerUser, { isLoading: isRegisterLoading }] = useRegisterUserMutation();

  const handleLoginSubmit = async (e) => {
    e.preventDefault();
    if (!loginEmail.trim() || !loginPassword.trim()) {
      setErrorMsg('Lütfen e-posta ve şifrenizi girin.');
      return;
    }
    setErrorMsg('');
    try {
      const result = await loginUser({ email: loginEmail, password: loginPassword }).unwrap();
      dispatch(setCredentials({ user: result.user, token: result.token }));
      navigate('/');
    } catch (err) {
      setErrorMsg(err.data?.detail || 'Giriş başarısız. Lütfen bilgilerinizi kontrol edin.');
    }
  };

  const handleDemoLogin = async () => {
    try {
      const result = await loginUser({ email: 'demo@dentalclinic.com', password: 'demopassword' }).unwrap();
      dispatch(setCredentials({ user: result.user, token: result.token }));
      navigate('/');
    } catch (err) {
      setErrorMsg('Demo girişi başarısız. Lütfen backend üzerinde demo kullanıcısı oluşturun.');
    }
  };

  const handleSignupSubmit = async (e) => {
    e.preventDefault();
    if (!signupName.trim() || !signupEmail.trim() || !signupPassword.trim()) {
      setErrorMsg('Lütfen tüm zorunlu alanları doldurun.');
      return;
    }
    if (signupPassword !== signupConfirmPassword) {
      setErrorMsg('Şifreler birbiriyle eşleşmiyor.');
      return;
    }
    if (!termsAccepted) {
      setErrorMsg('Lütfen kullanım koşullarını kabul edin.');
      return;
    }
    setErrorMsg('');
    try {
      const result = await registerUser({
        name: signupName,
        email: signupEmail,
        password: signupPassword,
        clinic_name: signupClinic,
        role: signupRole,
      }).unwrap();
      dispatch(setCredentials({ user: result.user, token: result.token }));
      navigate('/');
    } catch (err) {
      setErrorMsg(err.data?.detail || 'Kayıt işlemi başarısız oldu.');
    }
  };

  return (
    <div className="auth-container">
      {/* Visual Left Banner */}
      <div className="auth-banner">
        <div className="auth-banner__overlay"></div>
        <div className="auth-banner__content">
          <div className="auth-banner__brand">
            <div className="auth-banner__logo">
              <svg width="36" height="36" viewBox="0 0 32 32" fill="none">
                <rect width="32" height="32" rx="10" fill="#3B82F6"/>
                <path d="M16 6C12 6 9 9 9 13C9 17 11 19 13 21C14 22 15 23 15 25H17C17 23 18 22 19 21C21 19 23 17 23 13C23 9 20 6 16 6Z" fill="white"/>
              </svg>
            </div>
            <span className="auth-banner__brand-title">Dental Clinic</span>
          </div>

          <div className="auth-banner__hero">
            <h1 className="auth-banner__title">
              Yapay Zeka Destekli Diş Kliniği Yönetim Sistemi
            </h1>
            <p className="auth-banner__subtitle">
              Hasta iletişimini otomatikleştirin, randevuları akıllı yönetin ve klinik verimliliğinizi 3 katına çıkarın.
            </p>
          </div>

          <div className="auth-banner__features">
            <div className="auth-banner__feature-item">
              <div className="auth-banner__feature-icon">
                <FiCpu size={18} />
              </div>
              <div>
                <h4>7/24 Akıllı AI Asistanı</h4>
                <p>Hasta WhatsApp mesajlarını anında yanıtlar ve ön teşhis koyar.</p>
              </div>
            </div>

            <div className="auth-banner__feature-item">
              <div className="auth-banner__feature-icon">
                <FiMessageSquare size={18} />
              </div>
              <div>
                <h4>Omnichannel İletişim</h4>
                <p>WhatsApp, Instagram ve Web taleplerini tek merkezden yönetin.</p>
              </div>
            </div>

            <div className="auth-banner__feature-item">
              <div className="auth-banner__feature-icon">
                <FiShield size={18} />
              </div>
              <div>
                <h4>KVKK & Veri Güvenliği</h4>
                <p>Uçtan uca şifreli ve KVKK uyumlu güvenli altyapı.</p>
              </div>
            </div>
          </div>

          <div className="auth-banner__footer">
            <span>© 2026 Dental Clinic · Tüm Hakları Saklıdır</span>
          </div>
        </div>
      </div>

      {/* Auth Right Form Section */}
      <div className="auth-form-wrapper">
        <div className="auth-card">
          {/* Header Mobile Brand */}
          <div className="auth-card__header-mobile">
            <svg width="32" height="32" viewBox="0 0 32 32" fill="none">
              <rect width="32" height="32" rx="8" fill="#3B82F6"/>
              <path d="M16 6C12 6 9 9 9 13C9 17 11 19 13 21C14 22 15 23 15 25H17C17 23 18 22 19 21C21 19 23 17 23 13C23 9 20 6 16 6Z" fill="white"/>
            </svg>
            <h2>Dental Clinic</h2>
          </div>

          {/* Switch Tabs: Log In / Sign Up */}
          <div className="auth-tabs">
            <button
              type="button"
              className={`auth-tab ${activeTab === 'login' ? 'auth-tab--active' : ''}`}
              onClick={() => { setActiveTab('login'); setErrorMsg(''); }}
            >
              Giriş Yap
            </button>
            <button
              type="button"
              className={`auth-tab ${activeTab === 'signup' ? 'auth-tab--active' : ''}`}
              onClick={() => { setActiveTab('signup'); setErrorMsg(''); }}
            >
              Kayıt Ol
            </button>
            <div className={`auth-tab-indicator auth-tab-indicator--${activeTab}`} />
          </div>

          {errorMsg && (
            <div className="auth-error-alert">
              <span>{errorMsg}</span>
            </div>
          )}

          {/* ===== LOGIN FORM ===== */}
          {activeTab === 'login' && (
            <form className="auth-form" onSubmit={handleLoginSubmit}>
              <div className="auth-form__header">
                <h2>Hoş Geldiniz 👋</h2>
                <p>Klinik yönetim panelinize erişmek için bilgilerinizi girin.</p>
              </div>

              <div className="form-group">
                <label className="form-label">E-posta Adresi veya Telefon</label>
                <div className="form-input-wrapper">
                  <FiMail className="form-input-icon" />
                  <input
                    type="email"
                    className="form-input"
                    placeholder="ahmet@dentalclinic.com"
                    value={loginEmail}
                    onChange={(e) => setLoginEmail(e.target.value)}
                  />
                </div>
              </div>

              <div className="form-group">
                <div className="form-label-row">
                  <label className="form-label">Şifre</label>
                  <a href="#forgot" onClick={(e) => { e.preventDefault(); alert('Şifre sıfırlama bağlantısı e-postanıza gönderildi.'); }} className="forgot-link">
                    Şifremi Unuttum?
                  </a>
                </div>
                <div className="form-input-wrapper">
                  <FiLock className="form-input-icon" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    className="form-input"
                    placeholder="••••••••"
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                  />
                  <button
                    type="button"
                    className="password-toggle-btn"
                    onClick={() => setShowPassword(!showPassword)}
                  >
                    {showPassword ? <FiEyeOff size={16} /> : <FiEye size={16} />}
                  </button>
                </div>
              </div>

              <div className="form-options">
                <label className="checkbox-label">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                  />
                  <span>Beni Hatırla</span>
                </label>
              </div>

              <button type="submit" className="auth-submit-btn" disabled={isLoginLoading}>
                <span>{isLoginLoading ? 'Giriş Yapılıyor...' : 'Giriş Yap'}</span>
                {!isLoginLoading && <FiArrowRight size={18} />}
              </button>

              <div className="auth-divider">
                <span>veya</span>
              </div>

              <button
                type="button"
                className="auth-demo-btn"
                onClick={handleDemoLogin}
              >
                <span>🧪 Demo Hesabı İle Hızlı Giriş Yap</span>
              </button>
            </form>
          )}

          {/* ===== SIGN UP FORM ===== */}
          {activeTab === 'signup' && (
            <form className="auth-form" onSubmit={handleSignupSubmit}>
              <div className="auth-form__header">
                <h2>Hesap Oluşturun 🚀</h2>
                <p>Kliniğinizi dakikalar içinde dijitalleştirin.</p>
              </div>

              <div className="form-group">
                <label className="form-label">Ad Soyad *</label>
                <div className="form-input-wrapper">
                  <FiUser className="form-input-icon" />
                  <input
                    type="text"
                    className="form-input"
                    placeholder="Dr. Mehmet Öz"
                    value={signupName}
                    onChange={(e) => setSignupName(e.target.value)}
                    required
                  />
                </div>
              </div>

              <div className="form-group">
                <label className="form-label">Klinik Adı</label>
                <div className="form-input-wrapper">
                  <FiHome className="form-input-icon" />
                  <input
                    type="text"
                    className="form-input"
                    placeholder="Ör: DentElite Ağız ve Diş Sağlığı Polikliniği"
                    value={signupClinic}
                    onChange={(e) => setSignupClinic(e.target.value)}
                  />
                </div>
              </div>

              <div className="form-group">
                <label className="form-label">Rol Seçimi *</label>
                <div className="form-input-wrapper">
                  <FiUser className="form-input-icon" />
                  <select
                    className="form-input"
                    style={{ paddingLeft: '40px', appearance: 'none' }}
                    value={signupRole}
                    onChange={(e) => setSignupRole(e.target.value)}
                    required
                  >
                    <option value="manager">Yönetici (Manager)</option>
                    <option value="doctor">Doktor</option>
                    <option value="specialist">Uzman (Specialist)</option>
                    <option value="assistant">Uzman Yardımcısı</option>
                    <option value="banko">Resepsiyon (Banko)</option>
                  </select>
                </div>
              </div>

              <div className="form-group">
                <label className="form-label">E-posta Adresi *</label>
                <div className="form-input-wrapper">
                  <FiMail className="form-input-icon" />
                  <input
                    type="email"
                    className="form-input"
                    placeholder="info@dentelite.com"
                    value={signupEmail}
                    onChange={(e) => setSignupEmail(e.target.value)}
                    required
                  />
                </div>
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label className="form-label">Şifre *</label>
                  <div className="form-input-wrapper">
                    <FiLock className="form-input-icon" />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      className="form-input"
                      placeholder="••••••••"
                      value={signupPassword}
                      onChange={(e) => setSignupPassword(e.target.value)}
                      required
                    />
                    <button
                      type="button"
                      className="password-toggle-btn"
                      onClick={() => setShowPassword(!showPassword)}
                    >
                      {showPassword ? <FiEyeOff size={16} /> : <FiEye size={16} />}
                    </button>
                  </div>
                </div>

                <div className="form-group">
                  <label className="form-label">Şifre Tekrarı *</label>
                  <div className="form-input-wrapper">
                    <FiLock className="form-input-icon" />
                    <input
                      type={showConfirmPassword ? 'text' : 'password'}
                      className="form-input"
                      placeholder="••••••••"
                      value={signupConfirmPassword}
                      onChange={(e) => setSignupConfirmPassword(e.target.value)}
                      required
                    />
                    <button
                      type="button"
                      className="password-toggle-btn"
                      onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                    >
                      {showConfirmPassword ? <FiEyeOff size={16} /> : <FiEye size={16} />}
                    </button>
                  </div>
                </div>
              </div>

              <div className="form-options">
                <label className="checkbox-label">
                  <input
                    type="checkbox"
                    checked={termsAccepted}
                    onChange={(e) => setTermsAccepted(e.target.checked)}
                  />
                  <span>
                    <a href="#terms" onClick={(e) => e.preventDefault()}>Kullanım Koşulları</a> ve <a href="#privacy" onClick={(e) => e.preventDefault()}>Gizlilik Sözleşmesi</a>'ni kabul ediyorum.
                  </span>
                </label>
              </div>

              <button type="submit" className="auth-submit-btn" disabled={isRegisterLoading}>
                <span>{isRegisterLoading ? 'Kayıt Olunuyor...' : 'Kayıt Ol ve Başla'}</span>
                {!isRegisterLoading && <FiCheckCircle size={18} />}
              </button>

              <div className="auth-divider">
                <span>veya</span>
              </div>

              <button
                type="button"
                className="auth-demo-btn"
                onClick={handleDemoLogin}
              >
                <span>🧪 Demo Hesabı İle Hızlı Giriş Yap</span>
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
