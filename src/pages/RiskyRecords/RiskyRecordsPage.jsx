import { FiAlertTriangle } from 'react-icons/fi';
import '../placeholder.css';

export default function RiskyRecordsPage() {
  return (
    <div className="placeholder-page">
      <div className="placeholder-page__content">
        <div className="placeholder-page__icon placeholder-page__icon--danger">
          <FiAlertTriangle />
        </div>
        <h1 className="placeholder-page__title">Riskli Kayıtlar</h1>
        <p className="placeholder-page__text">
          AI tarafından riskli olarak işaretlenen hasta kayıtları burada listelenecektir.
        </p>
        <div className="placeholder-page__badge">Yakında</div>
      </div>
    </div>
  );
}
