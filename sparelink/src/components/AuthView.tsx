import React, { useState } from 'react';
import { ArrowLeft, Building2, ShieldCheck, Clock, Landmark } from 'lucide-react';
import { BrandMark } from './BrandMark';
import { AuthMode, BusinessKind, Factory, LegalDocument } from '../types';
import { KIND_META, KIND_ORDER } from '../utils/business';
import { isEmail } from '../utils/notifyEmail';
import { DocumentUpload } from './DocumentUpload';

interface AuthViewProps {
  authMode: AuthMode;
  factories: Factory[];
  onSetAuthMode: (mode: AuthMode) => void;
  onSelectFactory: (factoryId: string) => void;
  onRegisterFactory: (data: {
    kind: BusinessKind;
    name: string;
    area: string;
    city: string;
    regId: string;
    email: string;
    document: LegalDocument;
  }) => void;
  onBackLanding: () => void;
  onGoAuthority: () => void;
}

export const AuthView: React.FC<AuthViewProps> = ({
  authMode,
  factories,
  onSetAuthMode,
  onSelectFactory,
  onRegisterFactory,
  onBackLanding,
  onGoAuthority,
}) => {
  const [kind, setKind] = useState<BusinessKind>('factory');
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [area, setArea] = useState('');
  const [city, setCity] = useState('Nagpur');
  const [regId, setRegId] = useState('');
  const [document, setDocument] = useState<LegalDocument | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !area.trim() || !regId.trim()) {
      setError('Complete all required fields before submitting.');
      return;
    }
    if (!isEmail(email)) {
      setError('Enter a valid email address so we can send you alerts.');
      return;
    }
    if (!document) {
      setError(`Upload one legal document so the authority can verify your ${KIND_META[kind].label.toLowerCase()}.`);
      return;
    }
    setError(null);
    onRegisterFactory({
      kind,
      name: name.trim(),
      area: area.trim(),
      city: city.trim() || 'Nagpur',
      regId: regId.trim(),
      email: email.trim().toLowerCase(),
      document,
    });
  };

  return (
    <div className="min-h-screen flex flex-col">
      <header className="h-[70px] px-6 lg:px-10 flex items-center justify-between gap-8 border-b border-slate-700/35 bg-[#05070c]/80 backdrop-blur-md">
        <BrandMark onClick={onBackLanding} />
        <div className="flex items-center gap-2.5">
        <button
          type="button"
          onClick={onGoAuthority}
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs sm:text-sm font-medium text-slate-300 hover:text-white cursor-pointer whitespace-nowrap shrink-0"
        >
          <Landmark className="w-4 h-4 shrink-0" />
          <span>Authority login</span>
        </button>
        <button
          type="button"
          onClick={onBackLanding}
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs sm:text-sm font-medium text-slate-200 bg-white/[0.04] hover:bg-white/[0.08] border border-slate-700/60 transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          <ArrowLeft className="w-4 h-4 shrink-0" />
          <span>Back to Landing</span>
        </button>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center px-5 py-12">
        <div className="glass-panel w-full max-w-[540px] rounded-2xl p-6 sm:p-8">
          {/* Segmented control tabs */}
          <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#070b13] border border-slate-800/80 mb-6">
            <button
              type="button"
              onClick={() => onSetAuthMode('login')}
              className={`px-4 py-2 rounded-lg text-xs sm:text-sm font-medium transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                authMode === 'login'
                  ? 'bg-gradient-to-br from-cyan-300 to-cyan-500 text-[#031018] font-semibold'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              Factory Login
            </button>
            <button
              type="button"
              onClick={() => onSetAuthMode('register')}
              className={`px-4 py-2 rounded-lg text-xs sm:text-sm font-medium transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                authMode === 'register'
                  ? 'bg-gradient-to-br from-cyan-300 to-cyan-500 text-[#031018] font-semibold'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              Register
            </button>
          </div>

          {authMode === 'login' ? (
            <div>
              <h1 className="text-2xl font-semibold text-slate-50 mb-1.5">
                Factory Workspace Login
              </h1>
              <p className="text-sm text-slate-400 mb-6">
                Only verified factories can broadcast or respond to spare-part requests.
              </p>

              <div className="space-y-3">
                {factories.map((factory) => (
                  <div
                    key={factory.id}
                    className="p-4 rounded-xl bg-[#080d18]/90 border border-slate-700/45 hover:border-cyan-400/35 transition-colors flex items-center justify-between gap-4"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <Building2 className="w-4 h-4 text-slate-400 shrink-0" />
                        <span className="font-semibold text-sm text-slate-100 truncate">
                          {factory.name}
                        </span>
                      </div>
                      <div className="text-xs text-slate-400 mt-1 tabular-nums flex items-center gap-1.5 flex-wrap">
                        <span>
                          {factory.area}, {factory.city}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono">{factory.regId}</span>
                        <span aria-hidden="true">·</span>
                        <span
                          className={`inline-flex items-center gap-1 font-medium ${
                            factory.verified ? 'text-emerald-400' : 'text-amber-400'
                          }`}
                        >
                          {factory.verified ? (
                            <ShieldCheck className="w-3 h-3" />
                          ) : (
                            <Clock className="w-3 h-3" />
                          )}
                          {factory.verified ? 'Verified' : 'Pending'}
                        </span>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => onSelectFactory(factory.id)}
                      className="px-4 py-2 rounded-lg text-xs font-semibold text-[#031018] bg-gradient-to-br from-cyan-300 to-cyan-500 hover:brightness-110 transition-all cursor-pointer whitespace-nowrap shrink-0"
                    >
                      Enter
                    </button>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div>
              <h1 className="text-2xl font-semibold text-slate-50 mb-1.5">Register</h1>
              <p className="text-sm text-slate-400 mb-6">
                Choose what you are registering, then upload one legal document. The SpareLink authority checks it by hand before you can trade.
              </p>

              <form onSubmit={handleSubmit} className="space-y-4">
                <fieldset>
                  <legend className="block text-xs font-medium text-slate-300 mb-1.5">
                    What are you registering?
                  </legend>
                  <div className="grid sm:grid-cols-3 gap-2.5" role="radiogroup" aria-label="Business type">
                    {KIND_ORDER.map((k) => {
                      const active = kind === k;
                      return (
                        <button
                          key={k}
                          type="button"
                          role="radio"
                          aria-checked={active}
                          onClick={() => setKind(k)}
                          className={`text-left p-3 rounded-xl border transition-colors cursor-pointer ${
                            active
                              ? 'bg-cyan-400/[0.09] border-cyan-400/60 ring-2 ring-cyan-400/20'
                              : 'bg-[#05080f]/85 border-slate-700/60 hover:border-slate-500'
                          }`}
                        >
                          <span className="block text-sm font-semibold text-slate-100">{KIND_META[k].label}</span>
                          <span className="block text-[11px] leading-snug text-slate-400 mt-0.5">
                            {KIND_META[k].blurb}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </fieldset>

                <div>
                  <label htmlFor="reg-name" className="block text-xs font-medium text-slate-300 mb-1.5">
                    {KIND_META[kind].label} Name
                  </label>
                  <input
                    id="reg-name"
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder={
                      kind === 'factory' ? 'e.g. Kalyani Precision Forge' : kind === 'dealer' ? 'e.g. Nagpur Bearing Traders' : 'e.g. Sharma Motor Rewinding Works'
                    }
                    required
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#05080f]/85 border border-slate-700/60 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyan-400 focus:ring-2 focus:ring-cyan-400/20"
                  />
                </div>

                <div className="grid sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="reg-area" className="block text-xs font-medium text-slate-300 mb-1.5">
                      Industrial Area
                    </label>
                    <input
                      id="reg-area"
                      type="text"
                      value={area}
                      onChange={(e) => setArea(e.target.value)}
                      placeholder="Hingna MIDC"
                      required
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#05080f]/85 border border-slate-700/60 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyan-400 focus:ring-2 focus:ring-cyan-400/20"
                    />
                  </div>
                  <div>
                    <label htmlFor="reg-city" className="block text-xs font-medium text-slate-300 mb-1.5">
                      City
                    </label>
                    <input
                      id="reg-city"
                      type="text"
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      required
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#05080f]/85 border border-slate-700/60 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyan-400 focus:ring-2 focus:ring-cyan-400/20"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="reg-code" className="block text-xs font-medium text-slate-300 mb-1.5">
                    Registration / GST ID
                  </label>
                  <input
                    id="reg-code"
                    type="text"
                    value={regId}
                    onChange={(e) => setRegId(e.target.value)}
                    placeholder="MH-NGP-2026"
                    required
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#05080f]/85 border border-slate-700/60 font-mono text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyan-400 focus:ring-2 focus:ring-cyan-400/20"
                  />
                </div>

                <div>
                  <label htmlFor="reg-email" className="block text-xs font-medium text-slate-300 mb-1.5">
                    Email for alerts
                  </label>
                  <input
                    id="reg-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="stores@yourcompany.com"
                    required
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#05080f]/85 border border-slate-700/60 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyan-400 focus:ring-2 focus:ring-cyan-400/20"
                  />
                  <p className="text-[11px] text-slate-500 mt-1">
                    We email you when a request, offer or handover needs attention. It is never shown to other businesses.
                  </p>
                </div>

                <DocumentUpload value={document} onChange={setDocument} idPrefix="reg-doc" kind={kind} />

                {error && (
                  <p role="alert" className="text-xs text-amber-400">
                    {error}
                  </p>
                )}

                <button
                  type="submit"
                  className="w-full py-2.5 px-4 rounded-xl text-sm font-semibold text-[#031018] bg-gradient-to-br from-cyan-300 to-cyan-500 hover:brightness-110 transition-all cursor-pointer shadow-[0_8px_24px_rgba(34,211,238,0.24)]"
                >
                  Submit for authority review
                </button>
              </form>
            </div>
          )}
        </div>
      </main>
    </div>
  );
};
