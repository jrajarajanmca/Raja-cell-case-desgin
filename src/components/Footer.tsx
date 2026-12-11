import { useApp } from '../context/AppContext';

export function Footer() {
  const { t, navigate, isAdmin } = useApp();

  const linkGroups = [
    {
      heading: 'Studio & Design',
      links: [
        { label: t.nav.studio, path: '/studio' },
        { label: t.nav.ai, path: '/ai-generator' },
        { label: t.nav.templates, path: '/templates' },
        { label: t.nav.preview3d, path: '/preview-3d' },
      ],
    },
    {
      heading: 'Catalog & Pricing',
      links: [
        { label: t.nav.store, path: '/store' },
        { label: t.nav.brands, path: '/brands' },
        { label: 'Phone Models', path: '/models' },
        { label: t.nav.pricing, path: '/pricing' },
      ],
    },
    {
      heading: 'Account & Fulfillment',
      links: [
        { label: t.nav.myDesigns, path: '/my-designs' },
        { label: t.nav.myOrders, path: '/my-orders' },
        { label: t.nav.cart, path: '/cart' },
        { label: isAdmin ? t.nav.admin : t.nav.signIn, path: isAdmin ? '/admin' : '/auth' },
      ],
    },
  ];

  return (
    <footer className="border-t border-zinc-800/80 bg-[#09090B] text-zinc-400">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 grid grid-cols-1 md:grid-cols-4 gap-10">
        <div className="space-y-3">
          <p className="font-display text-base font-bold text-white tracking-tight">
            RAJA CASE STUDIO
          </p>
          <p className="text-sm text-zinc-400 leading-relaxed">
            AI DIGITAL SOLUTIONS · Precision custom smartphone cases engineered and UV-printed in India.
          </p>
          <p className="text-xs text-zinc-500">INR Pricing · Tamil & English Studio · Razorpay Verified</p>
        </div>

        {linkGroups.map((group) => (
          <div key={group.heading} className="space-y-3">
            <p className="text-xs font-semibold text-zinc-200 tracking-wide">{group.heading}</p>
            <ul className="space-y-2">
              {group.links.map((item) => (
                <li key={item.path}>
                  <a
                    href={item.path}
                    onClick={(e) => {
                      e.preventDefault();
                      navigate(item.path);
                    }}
                    className="text-sm text-zinc-400 hover:text-white transition-colors"
                  >
                    {item.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <div className="border-t border-zinc-900">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-5 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-zinc-500">
          <span>© {new Date().getFullYear()} AI DIGITAL SOLUTIONS. All rights reserved.</span>
          <span>Chennai · Bengaluru · Mumbai · Pan-India Delivery</span>
        </div>
      </div>
    </footer>
  );
}
