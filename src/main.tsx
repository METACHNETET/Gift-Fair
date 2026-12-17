import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { GiftFairApp } from './App.tsx';
import AdminPage from './AdminPage.tsx';
import FairHub from './FairHub.tsx';
import NewsletterPage from './NewsletterPage.tsx';
import UnsubscribePage from './UnsubscribePage.tsx';
import SummerFairGame from './games/summerfair/SummerFairGame.tsx';
import B2BFairGame from './games/b2bfair/B2BFairGame.tsx';
import CompetitionPage from './games/b2bfair/CompetitionPage.tsx';
import ClickerHost from './games/clicker/ClickerHost.tsx';
import ClickerPlay from './games/clicker/ClickerPlay.tsx';
import { CLICKER_PATH } from './games/clicker/shared.ts';
import './index.css';
import { AuthProvider } from './lib/AuthContext';
import { Toaster } from '../components/ui/sonner';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<FairHub />} />
          <Route path="/giftfair" element={<GiftFairApp />} />
          <Route path="/summerfair" element={<SummerFairGame />} />
          <Route path="/b2bfair" element={<B2BFairGame />} />
          <Route path="/b2bfair/competition" element={<CompetitionPage />} />
          <Route path={CLICKER_PATH} element={<ClickerPlay />} />
          <Route path={`${CLICKER_PATH}/host`} element={<ClickerHost />} />
          <Route path="/admin" element={<AdminPage />} />
          <Route path="/admin/newsletter" element={<NewsletterPage />} />
          <Route path="/unsubscribe" element={<UnsubscribePage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
        <Toaster position="top-center" richColors />
      </BrowserRouter>
    </AuthProvider>
  </StrictMode>,
);
