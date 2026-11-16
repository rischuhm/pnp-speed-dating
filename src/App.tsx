import { Route, Routes } from 'react-router-dom'
import Home from './pages/Home'
import Admin from './pages/Admin'
import CardPage from './pages/CardPage'
import PrintPage from './pages/PrintPage'

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/karte/:token" element={<CardPage />} />
      <Route path="/admin" element={<Admin />} />
      <Route path="/admin/druck" element={<PrintPage />} />
      <Route path="*" element={<Home />} />
    </Routes>
  )
}
