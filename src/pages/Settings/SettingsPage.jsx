import { useState, useRef } from 'react';
import { useForm } from 'react-hook-form';
import Button from '../../components/common/Button';
import { FiSave, FiUploadCloud, FiFile, FiX } from 'react-icons/fi';
import './SettingsPage.css';

export default function SettingsPage() {
  const { register, handleSubmit } = useForm({
    defaultValues: {
      aiInstructions: 'Sen Dental Clinic yapay zeka asistanısın. Hastalara karşı her zaman nazik, profesyonel ve anlayışlı ol. Kliniğimizin sunduğu hizmetler hakkında bilgi ver ve randevu almalarına yardımcı ol.',
    },
  });

  const [uploadedFiles, setUploadedFiles] = useState([]);
  const fileInputRef = useRef(null);

  const onSubmit = (data) => {
    const payload = {
      instructions: data.aiInstructions,
      knowledgeFiles: uploadedFiles.map(f => f.name)
    };
    console.log('AI Settings saved:', payload);
    alert('Yapay Zeka ayarları kaydedildi!');
  };

  const handleFileChange = (e) => {
    const files = Array.from(e.target.files);
    if (files.length === 0) return;
    
    const newFiles = files.map(file => ({
      id: Date.now() + Math.random().toString(36).substr(2, 9),
      name: file.name,
      size: (file.size / 1024 / 1024).toFixed(2) + ' MB'
    }));

    setUploadedFiles(prev => [...prev, ...newFiles]);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const removeFile = (id) => {
    setUploadedFiles(prev => prev.filter(f => f.id !== id));
  };

  const triggerFileInput = () => {
    fileInputRef.current?.click();
  };

  return (
    <div className="settings-page">
      <div className="settings-page__header">
        <h1 className="settings-page__title">Yapay Zeka Ayarları</h1>
        <p className="settings-page__subtitle">Asistanın davranışlarını ve bilgi kaynaklarını özelleştirin</p>
      </div>

      <form className="settings-form" onSubmit={handleSubmit(onSubmit)}>
        
        {/* AI Instructions */}
        <section className="settings-section">
          <h2 className="settings-section__title">Sistem Talimatları</h2>
          <p className="settings-section__desc">Yapay zekanın hastalara nasıl yanıt vermesi gerektiğini ve kişiliğini buradan belirleyebilirsiniz.</p>
          <div className="settings-field settings-field--full">
            <textarea
              className="settings-field__textarea"
              rows={8}
              placeholder="Örn: Kliniğimizin çalışma saatleri 09:00 - 18:00 arasıdır. Hastalara senli benli hitap etme..."
              {...register('aiInstructions', { required: true })}
            />
          </div>
        </section>

        {/* Knowledge Base Files */}
        <section className="settings-section">
          <h2 className="settings-section__title">Bilgi Kaynakları</h2>
          <p className="settings-section__desc">Fiyat listesi, tedavi detayları veya sık sorulan sorular gibi belgeleri (PDF, TXT, DOCX) yükleyerek yapay zekanın bu verileri kullanmasını sağlayın.</p>
          
          <div className="settings-dropzone" onClick={triggerFileInput}>
            <input 
              type="file" 
              multiple 
              className="settings-dropzone__input" 
              ref={fileInputRef}
              onChange={handleFileChange}
              accept=".pdf,.txt,.doc,.docx"
            />
            <div className="settings-dropzone__content">
              <FiUploadCloud className="settings-dropzone__icon" />
              <p className="settings-dropzone__text">Dosyaları buraya sürükleyin veya <span>göz atın</span></p>
              <p className="settings-dropzone__subtext">PDF, TXT, DOCX (Maks 10MB)</p>
            </div>
          </div>

          {uploadedFiles.length > 0 && (
            <div className="settings-file-list">
              <h3 className="settings-file-list__title">Yüklenen Belgeler ({uploadedFiles.length})</h3>
              <div className="settings-file-list__items">
                {uploadedFiles.map(file => (
                  <div key={file.id} className="settings-file-item">
                    <div className="settings-file-item__info">
                      <FiFile className="settings-file-item__icon" />
                      <div>
                        <p className="settings-file-item__name">{file.name}</p>
                        <p className="settings-file-item__size">{file.size}</p>
                      </div>
                    </div>
                    <button type="button" className="settings-file-item__remove" onClick={() => removeFile(file.id)}>
                      <FiX />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

        </section>

        <div className="settings-form__actions">
          <Button type="submit" variant="primary" icon={<FiSave />} id="btn-save-ai-settings">
            Ayarları Kaydet
          </Button>
        </div>
      </form>
    </div>
  );
}
