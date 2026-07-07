import { FiFileText } from 'react-icons/fi';
import '../placeholder.css';

export default function OpenRecordsPage() {
  return (
    <div className="placeholder-page">
      <div className="placeholder-page__content">
        <div className="placeholder-page__icon">
          <FiFileText />
        </div>
        <h1 className="placeholder-page__title">Açık Kayıtlar</h1>
        <p className="placeholder-page__text">
          Yanıt bekleyen ve işlem gerektiren açık kayıtlar burada listelenecektir.
        </p>
        <div className="placeholder-page__badge">Yakında</div>
      </div>
    </div>
  );
}
