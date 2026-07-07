import { FiBarChart2 } from 'react-icons/fi';
import '../placeholder.css';

export default function ReportsPage() {
  return (
    <div className="placeholder-page">
      <div className="placeholder-page__content">
        <div className="placeholder-page__icon">
          <FiBarChart2 />
        </div>
        <h1 className="placeholder-page__title">Raporlar</h1>
        <p className="placeholder-page__text">
          Hasta istatistikleri, tedavi raporları ve finansal analizler burada yer alacaktır.
        </p>
        <div className="placeholder-page__badge">Yakında</div>
      </div>
    </div>
  );
}
