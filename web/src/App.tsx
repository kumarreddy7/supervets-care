import { useEffect, useState, type ReactNode } from 'react';
import { BrowserRouter, HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { CLINIC, DEMO, fetchMe, type Me } from './lib/api';
import { Shell } from './layout/Shell';
import { ToastProvider } from './ui/kit';
import Dashboard from './pages/Dashboard';
import Appointments from './pages/Appointments';
import Clients, { ClientPage } from './pages/Clients';
import PetPage from './pages/Pet';
import Billing, { InvoicePage, NewBill } from './pages/Billing';
import Inventory, { ProductPage } from './pages/Inventory';
import Vendors, { NewPO, Orders, POPage, Reorder, VendorPage } from './pages/Vendors';
import WhatsApp, { Chat, Chats, Log, Templates } from './pages/WhatsApp';
import Reminders from './pages/Reminders';
import Reports from './pages/Reports';
import Settings from './pages/Settings';
import Login, { Unlock } from './pages/Login';

const Router = ({ children }: { children: ReactNode }) => DEMO ? <HashRouter>{children}</HashRouter> : <BrowserRouter>{children}</BrowserRouter>;

export default function App() {
  const [me, setMe] = useState<Me | null | undefined>(undefined);
  useEffect(() => { fetchMe().then(setMe).catch(() => setMe(null)); }, []);
  useEffect(() => { const out = () => setMe(null); addEventListener('svc:signed-out', out); return () => removeEventListener('svc:signed-out', out); }, []);
  useEffect(() => { if (DEMO && !CLINIC) { const f = () => fetchMe().then(setMe); addEventListener('svc:role', f); return () => removeEventListener('svc:role', f); } }, []);
  if (me === undefined) return <div className="min-h-dvh grid place-items-center"><Loader2 className="size-7 animate-spin text-brand-600" /></div>;
  return <ToastProvider>
    {!me ? (CLINIC ? <Unlock onIn={setMe} /> : <Login onIn={setMe} />) : <Router><Shell me={me}><Routes>
      <Route path="/" element={<Dashboard me={me} />} />
      <Route path="/appointments" element={<Appointments />} />
      <Route path="/clients" element={<Clients />} />
      <Route path="/clients/:id" element={<ClientPage />} />
      <Route path="/pets/:id" element={<PetPage me={me} />} />
      <Route path="/billing" element={<Billing />} />
      <Route path="/billing/new" element={<NewBill />} />
      <Route path="/billing/:id" element={<InvoicePage />} />
      <Route path="/reminders" element={<Reminders />} />
      <Route path="/whatsapp" element={<WhatsApp me={me} />} />
      <Route path="/whatsapp/chats" element={<Chats />} />
      <Route path="/whatsapp/chat/:clientId" element={<Chat />} />
      <Route path="/whatsapp/log" element={<Log />} />
      <Route path="/whatsapp/templates" element={<Templates me={me} />} />
      <Route path="/inventory" element={<Inventory />} />
      <Route path="/inventory/:id" element={<ProductPage />} />
      <Route path="/vendors" element={<Vendors />} />
      <Route path="/vendors/orders" element={<Orders />} />
      <Route path="/vendors/reorder" element={<Reorder />} />
      <Route path="/vendors/po/new" element={<NewPO />} />
      <Route path="/vendors/po/:id" element={<POPage />} />
      <Route path="/vendors/:id" element={<VendorPage />} />
      <Route path="/reports" element={me.role === 'frontdesk' ? <Navigate to="/" replace /> : <Reports />} />
      <Route path="/settings" element={<Settings me={me} />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes></Shell></Router>}
  </ToastProvider>;
}
