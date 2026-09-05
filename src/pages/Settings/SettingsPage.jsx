import { useState, useRef } from 'react';
import { useForm } from 'react-hook-form';
import {
  useGetKnowledgeDocumentsQuery,
  useUploadKnowledgeDocumentMutation,
  useDeleteKnowledgeDocumentMutation,
  useGetUsersQuery,
  useCreateUserMutation,
  useDeleteUserMutation,
  useGetRoleLabelsQuery,
  useUpdateRoleLabelsMutation,
} from '../../store/api/apiSlice';
import Button from '../../components/common/Button';
import Modal from '../../components/common/Modal';
import { FiSave, FiUploadCloud, FiFile, FiTrash2, FiUsers, FiBook, FiTag, FiPlus } from 'react-icons/fi';
import './SettingsPage.css';

export default function SettingsPage() {
  const [activeTab, setActiveTab] = useState('knowledge'); // 'knowledge' | 'users' | 'roles'
  const fileInputRef = useRef(null);

  // Knowledge Documents API
  const { data: documents, isLoading: isDocsLoading, refetch: refetchDocs } = useGetKnowledgeDocumentsQuery();
  const [uploadDoc, { isLoading: isUploading }] = useUploadKnowledgeDocumentMutation();
  const [deleteDoc] = useDeleteKnowledgeDocumentMutation();

  // Users API
  const { data: users, isLoading: isUsersLoading, refetch: refetchUsers } = useGetUsersQuery();
  const [createUser, { isLoading: isCreatingUser }] = useCreateUserMutation();
  const [deleteUser] = useDeleteUserMutation();
  const [showAddUserModal, setShowAddUserModal] = useState(false);
  const { register: regUser, handleSubmit: handleUserSubmit, reset: resetUserForm } = useForm();

  // Role Labels API
  const { data: roleLabelsData, refetch: refetchRoles } = useGetRoleLabelsQuery();
  const [updateRoleLabels, { isLoading: isSavingRoles }] = useUpdateRoleLabelsMutation();
  const { register: regRole, handleSubmit: handleRoleSubmit } = useForm();

  // Handle Knowledge File Upload
  const handleFileUpload = async (e) => {
    const files = Array.from(e.target.files);
    if (files.length === 0) return;

    for (const file of files) {
      const formData = new FormData();
      formData.append('file', file);
      try {
        await uploadDoc(formData).unwrap();
      } catch (err) {
        console.error('Dosya yükleme hatası:', err);
        alert(`Dosya yüklenemedi (${file.name}): ${err?.data?.detail || err.message}`);
      }
    }

    if (fileInputRef.current) fileInputRef.current.value = '';
    refetchDocs();
  };

  const handleDeleteDoc = async (id) => {
    if (!window.confirm('Bu belgeyi silmek istediğinize emin misiniz?')) return;
    try {
      await deleteDoc(id).unwrap();
      refetchDocs();
    } catch (err) {
      console.error('Belge silinemedi:', err);
    }
  };

  // Handle User Create
  const onAddUser = async (data) => {
    try {
      await createUser(data).unwrap();
      resetUserForm();
      setShowAddUserModal(false);
      refetchUsers();
    } catch (err) {
      alert(`Kullanıcı oluşturulamadı: ${err?.data?.detail || err.message}`);
    }
  };

  const handleDeleteUser = async (id) => {
    if (!window.confirm('Bu personeli silmek istediğinize emin misiniz?')) return;
    try {
      await deleteUser(id).unwrap();
      refetchUsers();
    } catch (err) {
      alert(`Kullanıcı silinemedi: ${err?.data?.detail || err.message}`);
    }
  };

  // Handle Role Labels
  const onSaveRoles = async (data) => {
    try {
      await updateRoleLabels({ role_labels: data }).unwrap();
      alert('Rol etiketleri güncellendi!');
      refetchRoles();
    } catch (err) {
      alert(`Roller güncellenemedi: ${err?.data?.detail || err.message}`);
    }
  };

  return (
    <div className="settings-page">
      <div className="settings-page__header">
        <h1 className="settings-page__title">Klinik & Sistem Ayarları</h1>
        <p className="settings-page__subtitle">
          Bilgi bankası belgeleri, klinik personeli ve rol yapılandırmasını yönetin
        </p>
      </div>

      {/* Settings Navigation Tabs */}
      <div className="settings-tabs">
        <button
          className={`settings-tab-btn ${activeTab === 'knowledge' ? 'settings-tab-btn--active' : ''}`}
          onClick={() => setActiveTab('knowledge')}
        >
          <FiBook /> Bilgi Bankası Belgeleri
        </button>
        <button
          className={`settings-tab-btn ${activeTab === 'users' ? 'settings-tab-btn--active' : ''}`}
          onClick={() => setActiveTab('users')}
        >
          <FiUsers /> Personel Yönetimi
        </button>
        <button
          className={`settings-tab-btn ${activeTab === 'roles' ? 'settings-tab-btn--active' : ''}`}
          onClick={() => setActiveTab('roles')}
        >
          <FiTag /> Rol Etiketleri
        </button>
      </div>

      {/* 1. KNOWLEDGE DOCUMENTS TAB */}
      {activeTab === 'knowledge' && (
        <section className="settings-section">
          <h2 className="settings-section__title">Klinik Bilgi Kaynakları (RAG)</h2>
          <p className="settings-section__desc">
            Fiyat listeleri, tedavi yönergeleri, hekim çalışma saatleri gibi belgeleri yükleyin. Yapay zeka asistanı hasta sorularını yanıtlarken bu belgeleri temel alır.
          </p>

          <div className="settings-dropzone" onClick={() => fileInputRef.current?.click()}>
            <input
              type="file"
              multiple
              className="settings-dropzone__input"
              ref={fileInputRef}
              onChange={handleFileUpload}
              accept=".pdf,.txt,.docx"
            />
            <div className="settings-dropzone__content">
              <FiUploadCloud className="settings-dropzone__icon" />
              <p className="settings-dropzone__text">
                {isUploading ? 'Belge yükleniyor...' : <>Belge yüklemek için <span>tıklayın</span> veya sürükleyin</>}
              </p>
              <p className="settings-dropzone__subtext">PDF, TXT, DOCX (Maks 10MB)</p>
            </div>
          </div>

          <div className="settings-file-list">
            <h3 className="settings-file-list__title">
              Aktif Bilgi Belgeleri ({documents?.length || 0})
            </h3>
            {isDocsLoading ? (
              <p style={{ color: 'var(--color-gray-400)' }}>Yükleniyor...</p>
            ) : !documents || documents.length === 0 ? (
              <p style={{ color: 'var(--color-gray-400)', fontSize: '13px' }}>Henüz yüklenmiş bilgi belgesi bulunmuyor.</p>
            ) : (
              <div className="settings-file-list__items">
                {documents.map((doc) => (
                  <div key={doc.id} className="settings-file-item">
                    <div className="settings-file-item__info">
                      <FiFile className="settings-file-item__icon" />
                      <div>
                        <p className="settings-file-item__name">{doc.filename}</p>
                        <p className="settings-file-item__size">
                          Durum: <strong>{doc.status}</strong> &bull; {doc.content_type || 'Belge'}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      className="settings-file-item__remove"
                      title="Sil"
                      onClick={() => handleDeleteDoc(doc.id)}
                    >
                      <FiTrash2 />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      )}

      {/* 2. USERS MANAGEMENT TAB */}
      {activeTab === 'users' && (
        <section className="settings-section">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
            <div>
              <h2 className="settings-section__title" style={{ margin: 0 }}>Klinik Personeli</h2>
              <p className="settings-section__desc" style={{ margin: '4px 0 0 0' }}>Sisteme erişebilen doktor, banko ve yönetici hesapları</p>
            </div>
            <Button variant="primary" size="sm" icon={<FiPlus />} onClick={() => setShowAddUserModal(true)}>
              Yeni Personel Ekle
            </Button>
          </div>

          {isUsersLoading ? (
            <p>Personel listesi yükleniyor...</p>
          ) : (
            <table className="settings-user-table">
              <thead>
                <tr>
                  <th>Ad Soyad</th>
                  <th>E-posta</th>
                  <th>Rol</th>
                  <th>Durum</th>
                  <th>İşlem</th>
                </tr>
              </thead>
              <tbody>
                {(users || []).map((u) => (
                  <tr key={u.id}>
                    <td><strong>{u.name}</strong></td>
                    <td>{u.email}</td>
                    <td>
                      <span style={{ textTransform: 'capitalize', fontWeight: 500 }}>{u.role}</span>
                    </td>
                    <td>
                      <span style={{ color: u.is_active ? 'var(--color-success)' : 'var(--color-danger)' }}>
                        {u.is_active ? 'Aktif' : 'Pasif'}
                      </span>
                    </td>
                    <td>
                      <button
                        className="settings-file-item__remove"
                        onClick={() => handleDeleteUser(u.id)}
                        title="Personeli Sil"
                      >
                        <FiTrash2 />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
      )}

      {/* 3. ROLE LABELS TAB */}
      {activeTab === 'roles' && (
        <section className="settings-section">
          <h2 className="settings-section__title">Rol Etiketleri & İsimlendirme</h2>
          <p className="settings-section__desc">Klinik panelinde görünen rol unvanlarını özelleştirin.</p>
          <form onSubmit={handleRoleSubmit(onSaveRoles)} style={{ maxWidth: '500px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <div>
              <label style={{ fontSize: '13px', fontWeight: 600, display: 'block', marginBottom: '4px' }}>Banko / Danışma Başlığı</label>
              <input
                type="text"
                defaultValue={roleLabelsData?.role_labels?.banko || 'Banko'}
                {...regRole('banko')}
                style={{ width: '100%', padding: '8px 12px', borderRadius: '6px', border: '1px solid #ccc' }}
              />
            </div>
            <div>
              <label style={{ fontSize: '13px', fontWeight: 600, display: 'block', marginBottom: '4px' }}>Doktor Başlığı</label>
              <input
                type="text"
                defaultValue={roleLabelsData?.role_labels?.doctor || 'Hekim'}
                {...regRole('doctor')}
                style={{ width: '100%', padding: '8px 12px', borderRadius: '6px', border: '1px solid #ccc' }}
              />
            </div>
            <div>
              <label style={{ fontSize: '13px', fontWeight: 600, display: 'block', marginBottom: '4px' }}>Yönetici Başlığı</label>
              <input
                type="text"
                defaultValue={roleLabelsData?.role_labels?.manager || 'Yönetici'}
                {...regRole('manager')}
                style={{ width: '100%', padding: '8px 12px', borderRadius: '6px', border: '1px solid #ccc' }}
              />
            </div>
            <Button type="submit" variant="primary" disabled={isSavingRoles} icon={<FiSave />}>
              Rol Başlıklarını Kaydet
            </Button>
          </form>
        </section>
      )}

      {/* Add User Modal */}
      <Modal isOpen={showAddUserModal} onClose={() => setShowAddUserModal(false)} title="Yeni Personel Ekle">
        <form onSubmit={handleUserSubmit(onAddUser)} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <div>
            <label style={{ fontSize: '13px', fontWeight: 600, display: 'block', marginBottom: '4px' }}>Ad Soyad *</label>
            <input
              type="text"
              required
              {...regUser('name', { required: true })}
              style={{ width: '100%', padding: '8px 12px', borderRadius: '6px', border: '1px solid #ccc' }}
            />
          </div>
          <div>
            <label style={{ fontSize: '13px', fontWeight: 600, display: 'block', marginBottom: '4px' }}>E-posta *</label>
            <input
              type="email"
              required
              {...regUser('email', { required: true })}
              style={{ width: '100%', padding: '8px 12px', borderRadius: '6px', border: '1px solid #ccc' }}
            />
          </div>
          <div>
            <label style={{ fontSize: '13px', fontWeight: 600, display: 'block', marginBottom: '4px' }}>Şifre *</label>
            <input
              type="password"
              required
              {...regUser('password', { required: true })}
              style={{ width: '100%', padding: '8px 12px', borderRadius: '6px', border: '1px solid #ccc' }}
            />
          </div>
          <div>
            <label style={{ fontSize: '13px', fontWeight: 600, display: 'block', marginBottom: '4px' }}>Rol *</label>
            <select
              {...regUser('role')}
              style={{ width: '100%', padding: '8px 12px', borderRadius: '6px', border: '1px solid #ccc' }}
            >
              <option value="banko">Banko / Resepsiyon</option>
              <option value="doctor">Doktor / Hekim</option>
              <option value="doctor_assistant">Doktor Asistanı</option>
              <option value="manager">Yönetici (Manager)</option>
              <option value="ops">Operasyon (Ops)</option>
            </select>
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '10px' }}>
            <Button type="button" variant="outline" onClick={() => setShowAddUserModal(false)}>İptal</Button>
            <Button type="submit" variant="primary" disabled={isCreatingUser}>Kaydet</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
