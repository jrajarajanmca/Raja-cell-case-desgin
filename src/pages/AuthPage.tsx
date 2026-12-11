import React, { useEffect, useState } from 'react';
import { LogOut, Save, ShieldCheck, User as UserIcon } from 'lucide-react';
import { doc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { useApp } from '../context/AppContext';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import type { Language } from '../types/domain';
import { isValidIndianPhone, isValidIndianPincode } from '../utils/pricing';

export function AuthPage() {
  const {
    lang,
    setLang,
    t,
    user,
    authReady,
    userProfile,
    userPrivate,
    isAdmin,
    signInWithGoogle,
    signOutUser,
    navigate,
    notify,
  } = useApp();

  const [displayName, setDisplayName] = useState(userProfile?.displayName || user?.displayName || '');
  const [preferredLang, setPreferredLang] = useState<Language>(userProfile?.preferredLang || lang);
  const [phone, setPhone] = useState(userPrivate?.phone || '');
  const [defaultAddress, setDefaultAddress] = useState(userPrivate?.defaultAddress || '');
  const [city, setCity] = useState(userPrivate?.city || 'Chennai');
  const [stateName, setStateName] = useState(userPrivate?.state || 'Tamil Nadu');
  const [pincode, setPincode] = useState(userPrivate?.pincode || '');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (userProfile) {
      setDisplayName(userProfile.displayName);
      setPreferredLang(userProfile.preferredLang);
    }
    if (userPrivate) {
      setPhone(userPrivate.phone || '');
      setDefaultAddress(userPrivate.defaultAddress || '');
      setCity(userPrivate.city || 'Chennai');
      setStateName(userPrivate.state || 'Tamil Nadu');
      setPincode(userPrivate.pincode || '');
    }
  }, [userProfile, userPrivate]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    if (displayName.trim().length < 1 || displayName.trim().length > 100) {
      notify('Display name must be between 1 and 100 characters.', 'error');
      return;
    }
    if (phone.trim() && !isValidIndianPhone(phone)) {
      notify('Please enter a valid 10-digit Indian phone number.', 'error');
      return;
    }
    if (pincode.trim() && !isValidIndianPincode(pincode)) {
      notify('Please enter a valid 6-digit Indian PIN code.', 'error');
      return;
    }

    setSaving(true);
    try {
      await updateDoc(doc(db, 'users', user.uid), {
        displayName: displayName.trim(),
        preferredLang,
        updatedAt: serverTimestamp(),
      });

      const privatePayload: Record<string, unknown> = {
        uid: user.uid,
        email: user.email || userPrivate?.email || 'user@example.com',
        updatedAt: serverTimestamp(),
      };
      if (phone.trim()) privatePayload.phone = phone.trim();
      if (defaultAddress.trim()) privatePayload.defaultAddress = defaultAddress.trim();
      if (city.trim()) privatePayload.city = city.trim();
      if (stateName.trim()) privatePayload.state = stateName.trim();
      if (pincode.trim()) privatePayload.pincode = pincode.trim();

      await setDoc(doc(db, 'users', user.uid, 'private', 'info'), privatePayload, { merge: true });
      setLang(preferredLang);
      notify(lang === 'ta' ? 'சுயவிவரம் சேமிக்கப்பட்டது.' : 'Account and delivery details saved.', 'success');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `users/${user.uid}`);
    } finally {
      setSaving(false);
    }
  };

  if (!authReady) {
    return (
      <main className="max-w-xl mx-auto px-4 py-16 text-center text-sm text-zinc-400">
        Checking account session...
      </main>
    );
  }

  if (!user) {
    return (
      <main className="max-w-lg mx-auto px-4 py-16">
        <div className="bg-[#121216] border border-zinc-800 rounded-xl p-8 space-y-6">
          <div className="space-y-2 text-center">
            <div className="w-12 h-12 rounded-xl bg-[#2563EB]/15 border border-[#2563EB]/40 flex items-center justify-center mx-auto">
              <UserIcon className="w-6 h-6 text-[#3B82F6]" />
            </div>
            <h1 className="font-display text-2xl font-bold text-white">{t.auth.title}</h1>
            <p className="text-sm text-zinc-400 leading-relaxed">{t.auth.subtitle}</p>
          </div>

          <button
            type="button"
            onClick={() => void signInWithGoogle()}
            className="w-full py-3.5 px-5 bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-sm font-semibold rounded-lg transition-colors"
          >
            {t.auth.googleBtn}
          </button>

          <div className="border-t border-zinc-800 pt-4 text-xs text-zinc-500 space-y-1.5">
            <p>· Save unlimited custom smartphone case layers in cloud</p>
            <p>· Verified Razorpay checkout &amp; live Indian shipping tracking</p>
            <p>· Manage bilingual Tamil/English studio preferences</p>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="max-w-4xl mx-auto px-4 sm:px-6 py-10 space-y-8">
      <div className="border-b border-zinc-800 pb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          {user.photoURL ? (
            <img
              src={user.photoURL}
              alt={user.displayName || 'Profile'}
              className="w-12 h-12 rounded-xl border border-zinc-700 object-cover"
            />
          ) : (
            <div className="w-12 h-12 rounded-xl bg-[#2563EB]/20 border border-[#2563EB]/40 flex items-center justify-center text-white font-bold">
              {(user.displayName || 'U').slice(0, 1)}
            </div>
          )}
          <div>
            <h1 className="font-display text-2xl font-bold text-white">
              {userProfile?.displayName || user.displayName || 'Creator Account'}
            </h1>
            <p className="text-xs text-zinc-400">{user.email}</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {isAdmin && (
            <button
              type="button"
              onClick={() => navigate('/admin')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold rounded-lg"
            >
              <ShieldCheck className="w-4 h-4" />
              <span>{t.nav.admin}</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => navigate('/my-designs')}
            className="px-3.5 py-2 bg-[#121216] border border-zinc-700 text-zinc-200 text-xs font-medium rounded-lg"
          >
            {t.nav.myDesigns}
          </button>
          <button
            type="button"
            onClick={() => navigate('/my-orders')}
            className="px-3.5 py-2 bg-[#121216] border border-zinc-700 text-zinc-200 text-xs font-medium rounded-lg"
          >
            {t.nav.myOrders}
          </button>
          <button
            type="button"
            onClick={() => void signOutUser()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#09090B] border border-zinc-700 hover:border-rose-500 text-zinc-300 hover:text-rose-300 text-xs font-medium rounded-lg"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>{t.auth.signOut}</span>
          </button>
        </div>
      </div>

      {/* Account Metrics */}
      <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-[#121216] border border-zinc-800 rounded-xl p-4 space-y-1">
          <p className="text-xs text-zinc-400">Studio Plan</p>
          <p className="font-display text-lg font-bold text-white uppercase">
            {userProfile?.plan || 'free'}
          </p>
        </div>
        <div className="bg-[#121216] border border-zinc-800 rounded-xl p-4 space-y-1">
          <p className="text-xs text-zinc-400">AI Cover Credits</p>
          <p className="font-mono-num text-lg font-bold text-[#3B82F6]">
            {userProfile?.aiCredits ?? 10}
          </p>
        </div>
        <div className="bg-[#121216] border border-zinc-800 rounded-xl p-4 space-y-1">
          <p className="text-xs text-zinc-400">Account Access</p>
          <p className="font-display text-lg font-bold text-white uppercase">
            {isAdmin ? 'Admin' : userProfile?.role || 'customer'}
          </p>
        </div>
      </section>

      {/* Editable Profile & Delivery Details */}
      <form
        onSubmit={handleSaveProfile}
        className="bg-[#121216] border border-zinc-800 rounded-xl p-6 space-y-5"
      >
        <h2 className="font-display text-lg font-semibold text-white">
          Profile &amp; Default India Delivery Address
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label htmlFor="acc-name" className="text-xs font-medium text-zinc-300">
              Display Name
            </label>
            <input
              id="acc-name"
              type="text"
              required
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="w-full px-3.5 py-2.5 bg-[#09090B] border border-zinc-700 rounded-lg text-sm text-white focus:outline-none focus:border-[#2563EB]"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="acc-lang" className="text-xs font-medium text-zinc-300">
              Preferred Language
            </label>
            <select
              id="acc-lang"
              value={preferredLang}
              onChange={(e) => setPreferredLang(e.target.value as Language)}
              className="w-full px-3.5 py-2.5 bg-[#09090B] border border-zinc-700 rounded-lg text-sm text-white focus:outline-none focus:border-[#2563EB]"
            >
              <option value="en">English</option>
              <option value="ta">தமிழ் (Tamil)</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label htmlFor="acc-phone" className="text-xs font-medium text-zinc-300">
              Mobile Number (+91)
            </label>
            <input
              id="acc-phone"
              type="tel"
              placeholder="9840012345"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="w-full px-3.5 py-2.5 bg-[#09090B] border border-zinc-700 rounded-lg text-sm text-white focus:outline-none focus:border-[#2563EB]"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="acc-pin" className="text-xs font-medium text-zinc-300">
              6-Digit PIN Code
            </label>
            <input
              id="acc-pin"
              type="text"
              placeholder="600001"
              value={pincode}
              onChange={(e) => setPincode(e.target.value)}
              className="w-full px-3.5 py-2.5 bg-[#09090B] border border-zinc-700 rounded-lg text-sm text-white font-mono-num focus:outline-none focus:border-[#2563EB]"
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="acc-addr" className="text-xs font-medium text-zinc-300">
            Default Delivery Street / Flat / Landmark
          </label>
          <input
            id="acc-addr"
            type="text"
            value={defaultAddress}
            onChange={(e) => setDefaultAddress(e.target.value)}
            className="w-full px-3.5 py-2.5 bg-[#09090B] border border-zinc-700 rounded-lg text-sm text-white focus:outline-none focus:border-[#2563EB]"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label htmlFor="acc-city" className="text-xs font-medium text-zinc-300">
              City
            </label>
            <input
              id="acc-city"
              type="text"
              value={city}
              onChange={(e) => setCity(e.target.value)}
              className="w-full px-3.5 py-2.5 bg-[#09090B] border border-zinc-700 rounded-lg text-sm text-white focus:outline-none focus:border-[#2563EB]"
            />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="acc-state" className="text-xs font-medium text-zinc-300">
              State
            </label>
            <input
              id="acc-state"
              type="text"
              value={stateName}
              onChange={(e) => setStateName(e.target.value)}
              className="w-full px-3.5 py-2.5 bg-[#09090B] border border-zinc-700 rounded-lg text-sm text-white focus:outline-none focus:border-[#2563EB]"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#2563EB] hover:bg-[#1D4ED8] disabled:bg-zinc-800 text-white text-xs font-semibold rounded-lg transition-colors"
        >
          <Save className="w-4 h-4" />
          <span>{saving ? 'Saving...' : 'Save Account Details'}</span>
        </button>
      </form>
    </main>
  );
}
