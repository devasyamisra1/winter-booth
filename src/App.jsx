import { Routes, Route } from "react-router-dom";
import InAppBanner from "./components/InAppBanner.jsx";
import Navbar from "./components/Navbar.jsx";
import Footer from "./components/Footer.jsx";
import Home from "./pages/Home.jsx";
import Booth from "./pages/Booth.jsx";
import Drops from "./pages/Drops.jsx";
import Vault from "./pages/Vault.jsx";

export default function App() {
  return (
    <>
      <InAppBanner />
      <Navbar />
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/start" element={<Booth key="left" side="left" />} />
        <Route path="/complete" element={<Booth key="right" side="right" />} />
        <Route path="/vault" element={<Vault />} />
        <Route path="/drops" element={<Drops />} />
      </Routes>
      <Footer />
    </>
  );
}