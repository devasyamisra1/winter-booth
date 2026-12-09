import { Routes, Route, Link } from "react-router-dom";
import Navbar from "./components/Navbar.jsx";
import Home from "./pages/Home.jsx";
import Booth from "./pages/Booth.jsx";

function Placeholder({ title }) {
  return (
    <main className="mx-auto max-w-3xl px-6 py-24 text-center animate-fade-up">
      <h1 className="font-display text-4xl font-extrabold">{title}</h1>
      <p className="mt-3 text-cream/70">This page is coming next.</p>
      <Link to="/" className="mt-6 inline-block text-frost underline underline-offset-4">
        ← Back home
      </Link>
    </main>
  );
}

export default function App() {
  return (
    <>
      <Navbar />
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/start" element={<Booth key="left" side="left" />} />
        <Route path="/complete" element={<Booth key="right" side="right" />} />
        <Route path="/drops" element={<Placeholder title="Crazy Winter Drops" />} />
      </Routes>
    </>
  );
}