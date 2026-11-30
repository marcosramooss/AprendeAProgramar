import { Link } from 'react-router-dom';

export function NotFoundPage() {
  return (
    <div className="error-state">
      <span className="eyebrow">Error 404</span>
      <h2>Esta página no existe</h2>
      <p>
        <code>NullPointerException</code>: la ruta que buscas apunta a <code>null</code>.
      </p>
      <Link to="/" className="btn btn-primary">
        Volver al inicio
      </Link>
    </div>
  );
}
