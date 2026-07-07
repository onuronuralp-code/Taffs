import { FiClock } from 'react-icons/fi';
import '../placeholder.css';

export default function DoctorWaitingPage() {
  return (
    <div className="placeholder-page">
      <div className="placeholder-page__content">
        <div className="placeholder-page__icon">
          <FiClock />
        </div>
        <h1 className="placeholder-page__title">Doktor Bekleyen</h1>
        <p className="placeholder-page__text">
          Doktor yanıtı veya onayı bekleyen hastalar burada görüntülenecektir.
        </p>
        <div className="placeholder-page__badge">Yakında</div>
      </div>
    </div>
  );
}
