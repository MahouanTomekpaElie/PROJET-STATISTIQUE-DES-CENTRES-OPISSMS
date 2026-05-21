{/* fichier App.tsx */}

import { Routes, Route, Navigate } from 'react-router-dom'
import LoginPage      from './Loginpage.jsx'
import DashboardCard  from './DashboardCard.jsx'

import Accueil         from './pages/Accueil.jsx'

import Entreprises     from './pages/Entreprises.jsx'


import CentreAjouter    from './pages/centres/Centreajouter.tsx'
import CentreGestion    from './pages/centres/Centregestion.tsx'
import CentreStatAbonnement    from './pages/centres/Centrestatabonnement.tsx'

import StatStructures    from './pages/centres/Statstructures.tsx'


import './index.css';



export default function App() {
  return (
    <Routes>
      {/* Page de connexion */}
      <Route path="/" element={<LoginPage />} />

      {/* Layout DashboardCard = parent (sidebar + navbar + <Outlet />)
          Équivalent de @extends('layouts.dashboard') en Laravel       */}
      <Route path="/dashboard" element={<DashboardCard />}>
        {/* Route index = /dashboard → Accueil (équiv. route::get('/dashboard')) */}
        <Route index element={<Accueil />} />

        {/* Pages enfants injectées dans <Outlet /> */}
        
        <Route path="entreprises"           element={<Entreprises />} />
        
        
        <Route path="centres/ajouter"      element={<CentreAjouter />} />
        <Route path="centres/gestion"        element={<CentreGestion />} />
         <Route path="centres/stats-abonnements"   element={<CentreStatAbonnement />} />

       
        <Route path="centres/stat-structures"   element={<StatStructures />} />
        


      </Route>

      {/* Fallback → login */}
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}