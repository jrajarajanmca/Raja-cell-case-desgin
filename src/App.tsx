import { ErrorBoundary } from './components/ErrorBoundary';
import { Footer } from './components/Footer';
import { Navbar } from './components/Navbar';
import { AppProvider, useApp } from './context/AppContext';
import { AdminDashboardPage } from './pages/AdminDashboardPage';
import { AiGeneratorPage } from './pages/AiGeneratorPage';
import { AuthPage } from './pages/AuthPage';
import { CartPage } from './pages/CartPage';
import { CheckoutPage } from './pages/CheckoutPage';
import { HomePage } from './pages/HomePage';
import { MyDesignsPage } from './pages/MyDesignsPage';
import { MyOrdersPage } from './pages/MyOrdersPage';
import { PhoneCatalogPage } from './pages/PhoneCatalogPage';
import { Preview3DPage } from './pages/Preview3DPage';
import { PricingPage } from './pages/PricingPage';
import { ProductDetailPage } from './pages/ProductDetailPage';
import { StorePage } from './pages/StorePage';
import { StudioEditorPage } from './pages/StudioEditorPage';
import { TemplatesPage } from './pages/TemplatesPage';

function AppShell() {
  const { route, toast } = useApp();

  const renderPage = () => {
    if (route === '/' || route === '') return <HomePage />;
    if (route === '/ai-generator') return <AiGeneratorPage />;
    if (route === '/studio') return <StudioEditorPage />;
    if (route === '/templates') return <TemplatesPage />;
    if (route === '/brands') return <PhoneCatalogPage initialTab="brands" />;
    if (route === '/models') return <PhoneCatalogPage initialTab="models" />;
    if (route === '/preview-3d') return <Preview3DPage />;
    if (route === '/store') return <StorePage />;
    if (route.startsWith('/product/')) {
      const id = route.slice('/product/'.length);
      return <ProductDetailPage productId={id} />;
    }
    if (route === '/cart') return <CartPage />;
    if (route === '/checkout') return <CheckoutPage />;
    if (route === '/my-designs') return <MyDesignsPage />;
    if (route === '/my-orders') return <MyOrdersPage />;
    if (route === '/pricing') return <PricingPage />;
    if (route === '/auth') return <AuthPage />;
    if (route === '/admin') return <AdminDashboardPage />;
    return <HomePage />;
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#09090B] text-[#FAFAFA]">
      <Navbar />
      <div className="flex-1">{renderPage()}</div>
      <Footer />

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed bottom-5 right-5 z-50 max-w-sm px-4 py-3 rounded-xl border text-xs font-medium shadow-2xl ${
            toast.tone === 'error'
              ? 'bg-rose-950 border-rose-700 text-rose-100'
              : toast.tone === 'success'
                ? 'bg-emerald-950 border-emerald-700 text-emerald-100'
                : 'bg-[#121216] border-zinc-700 text-zinc-100'
          }`}
        >
          {toast.text}
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AppProvider>
        <AppShell />
      </AppProvider>
    </ErrorBoundary>
  );
}
