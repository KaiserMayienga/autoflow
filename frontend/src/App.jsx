import { useEffect, useState } from "react";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import Navbar from "./components/Navbar";
import Footer from "./components/Footer";
import Home from "./pages/Home";
import Services from "./pages/Services";
import RequestService from "./pages/RequestService";
import Dashboard from "./pages/Dashboard";
import RequestDetail from "./pages/RequestDetail";
import Inventory from "./pages/Inventory";
import Technicians from "./pages/Technicians";
import Invoices from "./pages/Invoices";
import InvoiceView from "./pages/InvoiceView";
import Login from "./pages/Login";
import { hasToken, logout } from "./services/api";

export default function App() {
  const [authed, setAuthed] = useState(hasToken());

  useEffect(() => {
    const out = () => setAuthed(false); // API answered 401: token expired
    window.addEventListener("autoflow:logout", out);
    return () => window.removeEventListener("autoflow:logout", out);
  }, []);

  if (!authed) return <Login onSuccess={() => setAuthed(true)} />;

  return (
    <BrowserRouter>
      <div className="d-flex flex-column min-vh-100">
        <Navbar onLogout={() => { logout(); setAuthed(false); }} />
        <main className="flex-grow-1">
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/services" element={<Services />} />
            <Route path="/request" element={<RequestService />} />
            <Route path="/dashboard" element={<Dashboard />} />
            <Route path="/requests/:id" element={<RequestDetail />} />
            <Route path="/inventory" element={<Inventory />} />
            <Route path="/technicians" element={<Technicians />} />
            <Route path="/invoices" element={<Invoices />} />
            <Route path="/invoices/:id" element={<InvoiceView />} />
            <Route path="*" element={<div className="container py-5"><h3>Page not found</h3></div>} />
          </Routes>
        </main>
        <Footer />
      </div>
    </BrowserRouter>
  );
}
