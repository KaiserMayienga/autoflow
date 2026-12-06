export default function Footer() {
  return (
    <footer className="bg-dark text-secondary py-3 mt-5">
      <div className="container small text-center">
        &copy; {new Date().getFullYear()} AutoFlow - Automotive Workshop Management
      </div>
    </footer>
  );
}
