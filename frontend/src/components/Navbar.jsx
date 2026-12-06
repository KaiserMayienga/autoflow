import { NavLink } from "react-router-dom";

export default function Navbar({ onLogout }) {
  const link = ({ isActive }) => "nav-link" + (isActive ? " active fw-semibold" : "");
  return (
    <nav className="navbar navbar-expand-md navbar-dark bg-dark">
      <div className="container">
        <NavLink className="navbar-brand fw-bold" to="/">Auto<span>Flow</span></NavLink>
        <ul className="navbar-nav ms-auto flex-row flex-wrap gap-3">
          <li className="nav-item"><NavLink end to="/" className={link}>Home</NavLink></li>
          <li className="nav-item"><NavLink to="/services" className={link}>Services</NavLink></li>
          <li className="nav-item"><NavLink to="/request" className={link}>Request Service</NavLink></li>
          <li className="nav-item"><NavLink to="/dashboard" className={link}>Dashboard</NavLink></li>
          <li className="nav-item"><NavLink to="/technicians" className={link}>Technicians</NavLink></li>
          <li className="nav-item"><NavLink to="/inventory" className={link}>Inventory</NavLink></li>
          <li className="nav-item"><NavLink to="/invoices" className={link}>Invoices</NavLink></li>
          <li className="nav-item"><button className="btn btn-sm btn-outline-light" onClick={onLogout}>Sign out</button></li>
        </ul>
      </div>
    </nav>
  );
}
