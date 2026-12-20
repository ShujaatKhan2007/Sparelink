import React from 'react';
import { Camera, ShieldCheck, ArrowRight, Lock, Check, PhoneCall } from 'lucide-react';
import { BrandMark } from './BrandMark';
import { PartImage } from './PartImage';
import { NagpurFactoryMap } from './NagpurFactoryMap';
import { ASSETS } from '../store/initialState';
import { Factory, WorkspaceTab } from '../types';

interface LandingViewProps {
  factories: Factory[];
  onGoAuth: () => void;
  onGoAuthority: () => void;
  onGoWorkspace: (tab: WorkspaceTab) => void;
}

export const LandingView: React.FC<LandingViewProps> = ({
  factories,
  onGoAuth,
  onGoAuthority,
  onGoWorkspace,
}) => {
  const verifiedCount = factories.filter((f) => f.verified).length;
  const hubNodes = [
    { name: 'Hingna MIDC', role: 'Gear & Housing Hub', position: 'top-[13%] left-[6%]' },
    { name: 'Butibori MIDC', role: 'Bearings & Drives', position: 'top-[15%] right-[6%]' },
    { name: 'Kalmeshwar MIDC', role: 'Automation & Stamping', position: 'bottom-[13%] left-[7%]' },
    { name: 'MIHAN Area', role: 'Hydraulics & Motors', position: 'bottom-[15%] right-[6%]' },
  ];

  return (
    <div className="min-h-screen flex flex-col">
      {/* Top Bar Contract: 3 zones separated by gap-8 */}
      <header className="sticky top-0 z-40 h-[70px] px-6 lg:px-10 flex items-center justify-between gap-8 border-b border-slate-700/35 bg-[#05070c]/80 backdrop-blur-md">
        <BrandMark onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })} />

        <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-300">
          <a
            href="#how-it-works"
            className="hover:text-cyan-300 transition-colors whitespace-nowrap shrink-0"
          >
            How It Works
          </a>
          <a
            href="#network"
            className="hover:text-cyan-300 transition-colors whitespace-nowrap shrink-0"
          >
            Network
          </a>
          <a
            href="#privacy"
            className="hover:text-cyan-300 transition-colors whitespace-nowrap shrink-0"
          >
            Privacy
          </a>
          <button
            type="button"
            onClick={onGoAuth}
            className="hover:text-cyan-300 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Factory Login
          </button>
        </nav>

        <button
          type="button"
          onClick={() => onGoWorkspace('identify')}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold text-[#031018] bg-gradient-to-br from-cyan-300 to-cyan-500 hover:brightness-110 transition-all cursor-pointer whitespace-nowrap shrink-0 shadow-[0_6px_22px_rgba(34,211,238,0.24)]"
        >
          <Camera className="w-4 h-4 shrink-0" />
          <span>Find a Spare Part</span>
        </button>
      </header>

      <main className="flex-1">
        {/* Hero Split Section */}
        <section className="max-w-[1200px] mx-auto px-6 lg:px-9 pt-14 pb-12 lg:pt-20 lg:pb-16 grid lg:grid-cols-[1.12fr_0.88fr] gap-12 items-center">
          <div>
            <p className="text-xs font-medium tracking-wide text-cyan-300 mb-4">
              Industrial Spare-Part Recovery · Nagpur Manufacturing Belt
            </p>
            <h1
              className="font-display text-4xl sm:text-[50px] leading-[1.07] font-bold bg-gradient-to-br from-white via-slate-200 to-cyan-300 bg-clip-text text-transparent mb-5"
              style={{ textWrap: 'balance' }}
            >
              The Right Part. The Right Factory. Faster.
            </h1>
            <p className="text-[16px] leading-relaxed text-slate-300 max-w-[540px] mb-8">
              Upload spare-part photographs, verify exact model and dimensions with side-by-side
              matching, and connect privately through the SpareLink team with verified nearby
              factories.
            </p>

            <div className="flex flex-wrap items-center gap-3 mb-9">
              <button
                type="button"
                onClick={() => onGoWorkspace('identify')}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold text-[#031018] bg-gradient-to-br from-cyan-300 to-cyan-500 hover:brightness-110 hover:-translate-y-0.5 transition-all cursor-pointer whitespace-nowrap shrink-0 shadow-[0_8px_28px_rgba(34,211,238,0.28)]"
              >
                <Camera className="w-4 h-4 shrink-0" />
                <span>Find a Spare Part</span>
              </button>
              <button
                type="button"
                onClick={onGoAuth}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold text-slate-100 bg-white/[0.04] hover:bg-white/[0.08] border border-slate-700/60 hover:border-cyan-400/40 transition-all cursor-pointer whitespace-nowrap shrink-0"
              >
                <ShieldCheck className="w-4 h-4 shrink-0 text-cyan-300" />
                <span>Factory Login</span>
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-8 pt-6 border-t border-slate-800/80">
              <div>
                <div className="font-mono text-xl font-bold text-cyan-300 tabular-nums">
                  {verifiedCount} Verified
                </div>
                <div className="text-xs text-slate-400 mt-0.5">Active factory nodes ready</div>
              </div>
              <div>
                <div className="font-mono text-xl font-bold text-emerald-400">Private</div>
                <div className="text-xs text-slate-400 mt-0.5">SpareLink team mediation</div>
              </div>
              <div>
                <div className="font-mono text-xl font-bold text-slate-100 tabular-nums">4 Hubs</div>
                <div className="text-xs text-slate-400 mt-0.5">MIDC industrial corridors</div>
              </div>
            </div>
          </div>

          {/* Orbital Network Visual Anchor */}
          <div className="relative h-[390px] sm:h-[420px] rounded-2xl border border-slate-700/40 bg-[radial-gradient(circle_at_50%_50%,rgba(34,211,238,0.12),rgba(139,92,246,0.06)_55%,rgba(11,15,25,0.92)_85%)] overflow-hidden flex items-center justify-center shadow-[0_22px_48px_rgba(0,0,0,0.5)]">
            <div className="absolute w-[220px] h-[220px] rounded-full border border-dashed border-cyan-400/25 animate-orbit-slow" />
            <div className="absolute w-[330px] h-[330px] rounded-full border border-dashed border-violet-400/20 animate-orbit-reverse" />

            <svg
              aria-hidden="true"
              className="absolute inset-0 w-full h-full pointer-events-none"
            >
              <line
                x1="22%"
                y1="20%"
                x2="50%"
                y2="50%"
                stroke="rgba(34,211,238,0.34)"
                strokeWidth="1.25"
                strokeDasharray="4 4"
              />
              <line
                x1="78%"
                y1="22%"
                x2="50%"
                y2="50%"
                stroke="rgba(139,92,246,0.38)"
                strokeWidth="1.25"
                strokeDasharray="4 4"
              />
              <line
                x1="24%"
                y1="80%"
                x2="50%"
                y2="50%"
                stroke="rgba(16,185,129,0.38)"
                strokeWidth="1.25"
                strokeDasharray="4 4"
              />
              <line
                x1="78%"
                y1="78%"
                x2="50%"
                y2="50%"
                stroke="rgba(34,211,238,0.34)"
                strokeWidth="1.25"
                strokeDasharray="4 4"
              />
            </svg>

            {hubNodes.map((node) => (
              <div
                key={node.name}
                className={`absolute ${node.position} px-3 py-1.5 rounded-lg bg-[#0b0f19]/92 border border-cyan-400/30 shadow-[0_8px_22px_rgba(0,0,0,0.5)] z-10`}
              >
                <div className="font-mono text-[11px] font-semibold text-slate-100 whitespace-nowrap">
                  {node.name}
                </div>
              </div>
            ))}

            {/* Central Part Macro Core */}
            <div className="relative z-10 w-[148px] h-[148px] rounded-full border-2 border-cyan-400/60 overflow-hidden shadow-[0_0_46px_rgba(34,211,238,0.25)] animate-core-float">
              <PartImage
                src={ASSETS.bearingCore}
                alt="SKF 6205 deep groove ball bearing studio macro"
                className="w-full h-full object-cover scale-105"
                fallbackLabel="SKF 6205"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#05070c]/90 via-[#05070c]/20 to-transparent flex flex-col items-center justify-end pb-3.5 text-center">
                <span className="font-mono text-[11px] font-bold text-cyan-300 tracking-wide">
                  SKF 6205
                </span>
                <span className="font-mono text-[10px] text-slate-200 tabular-nums">
                  25 × 52 × 15 mm
                </span>
              </div>
            </div>
          </div>
        </section>

        {/* How It Works — 3-Column Capabilities */}
        <section id="how-it-works" className="max-w-[1200px] mx-auto px-6 lg:px-9 py-10 lg:py-14">
          <div className="mb-8 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <h2 className="text-2xl sm:text-3xl font-semibold text-slate-50">
                Built for zero-downtime factory coordination
              </h2>
              <p className="text-sm text-slate-400 mt-1.5">
                Three steps from a broken component photograph to a verified nearby factory handoff.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onGoWorkspace('compare')}
              className="inline-flex items-center gap-1.5 text-sm font-medium text-cyan-300 hover:text-cyan-200 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <span>Inspect live comparison</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          <div className="grid md:grid-cols-3 gap-5">
            <article className="glass-panel rounded-2xl p-6">
              <p className="font-mono text-xs text-cyan-400 mb-3">01 · Vision &amp; Quality</p>
              <h3 className="text-lg font-semibold text-slate-50 mb-2">
                Photo Quality &amp; Part Extraction
              </h3>
              <p className="text-sm text-slate-400 leading-relaxed">
                Checks photo exposure and sharpness immediately, extracts part name, brand, and
                model code, and lets plant engineers confirm dimensions before broadcasting.
              </p>
            </article>

            <article className="glass-panel rounded-2xl p-6">
              <p className="font-mono text-xs text-amber-400 mb-3">02 · Side-by-Side Match</p>
              <h3 className="text-lg font-semibold text-slate-50 mb-2">
                Dimension &amp; Model Warnings
              </h3>
              <p className="text-sm text-slate-400 leading-relaxed">
                Compares requested and available spare parts side by side, flagging seal variants
                like 2RS or bore-size differences before you dispatch a runner.
              </p>
            </article>

            <article className="glass-panel rounded-2xl p-6">
              <p className="font-mono text-xs text-emerald-400 mb-3">03 · Privacy Protected</p>
              <h3 className="text-lg font-semibold text-slate-50 mb-2">
                SpareLink Team Mediation
              </h3>
              <p className="text-sm text-slate-400 leading-relaxed">
                Factory phone numbers stay completely private. Verified industrial members coordinate
                inspection and pickup discreetly through the SpareLink operations desk.
              </p>
            </article>
          </div>
        </section>

        {/* Live Nagpur Map & Privacy Section */}
        <section
          id="network"
          className="max-w-[1200px] mx-auto px-6 lg:px-9 py-8 pb-16 space-y-6"
        >
          <div className="glass-panel rounded-2xl p-6 sm:p-7">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-5">
              <div>
                <h2 className="text-xl sm:text-2xl font-semibold text-slate-50 mb-1">
                  Live Nagpur Factory Network
                </h2>
                <p className="text-sm text-slate-400">
                  Registered plants across Hingna, Butibori, Kalmeshwar, and MIHAN industrial areas
                  in Nagpur. Click any pin to inspect or call its AI desk.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onGoWorkspace('map')}
                className="text-xs font-semibold text-cyan-300 hover:text-cyan-200 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                Open full map workspace →
              </button>
            </div>

            <NagpurFactoryMap
              factories={factories}
              onCallFactory={() => onGoWorkspace('calls')}
              heightClass="h-[380px]"
            />
          </div>

          <div className="grid lg:grid-cols-[1.2fr_0.8fr] gap-6 items-stretch">
            <div className="glass-panel rounded-2xl p-6 sm:p-7 flex flex-col justify-between">
              <div>
                <h2 className="text-xl font-semibold text-slate-50 mb-1.5">
                  Registered Nagpur Factories
                </h2>
                <p className="text-sm text-slate-400 mb-6">
                  Only verified industrial facilities can broadcast spare-part requests or respond
                  to incoming alerts.
                </p>

                <div className="divide-y divide-slate-800/80">
                  {factories.map((factory) => (
                    <div
                      key={factory.id}
                      className="py-3.5 flex items-center justify-between gap-4"
                    >
                      <div className="min-w-0">
                        <div className="text-sm font-medium text-slate-100 truncate">
                          {factory.name}
                        </div>
                        <div className="text-xs text-slate-400 mt-0.5 tabular-nums">
                          {factory.area}, {factory.city} · {factory.regId}
                        </div>
                      </div>
                      <span
                        className={`text-xs font-medium whitespace-nowrap shrink-0 ${
                          factory.verified ? 'text-emerald-400' : 'text-amber-400'
                        }`}
                      >
                        {factory.verified ? 'Verified' : 'Pending'}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="pt-5 mt-2 border-t border-slate-800/80 flex items-center justify-between gap-4">
                <span className="text-xs text-slate-400">
                  Want to join the Nagpur network as a verified plant?
                </span>
                <button
                  type="button"
                  onClick={onGoAuth}
                  className="text-xs font-semibold text-cyan-300 hover:text-cyan-200 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  Register factory →
                </button>
              </div>
            </div>

            <div
              id="privacy"
              className="glass-panel rounded-2xl p-6 sm:p-7 flex flex-col justify-between"
            >
              <div>
                <div className="w-10 h-10 rounded-xl bg-cyan-400/10 border border-cyan-400/25 flex items-center justify-center text-cyan-300 mb-4">
                  <Lock className="w-5 h-5" />
                </div>
                <h2 className="text-xl font-semibold text-slate-50 mb-2">
                  AI Calling Agent &amp; Privacy
                </h2>
                <p className="text-sm text-slate-400 leading-relaxed mb-5">
                  Speak with an AI representative acting on behalf of the contacted factory to
                  verify stock, seal variants, and pickup timing while phone numbers stay hidden.
                </p>

                <ul className="space-y-3 text-sm text-slate-300">
                  <li className="flex items-start gap-2.5">
                    <Check className="w-4 h-4 text-emerald-400 mt-0.5 shrink-0" />
                    <span>Direct phone numbers and emails are never shared between plants.</span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <PhoneCall className="w-4 h-4 text-cyan-300 mt-0.5 shrink-0" />
                    <span>Voice-enabled AI representative speaks on behalf of each factory.</span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <Check className="w-4 h-4 text-emerald-400 mt-0.5 shrink-0" />
                    <span>Every call saves a structured summary and pickup recommendation.</span>
                  </li>
                </ul>
              </div>

              <button
                type="button"
                onClick={() => onGoWorkspace('calls')}
                className="mt-6 w-full py-2.5 px-4 rounded-xl text-sm font-semibold text-[#031018] bg-gradient-to-br from-cyan-300 to-cyan-500 hover:brightness-110 transition-all cursor-pointer whitespace-nowrap"
              >
                Try AI Calling Agent
              </button>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-800/80 py-6 px-6 lg:px-10">
        <div className="max-w-[1200px] mx-auto flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500">
          <span>SpareLink AI · Industrial Spare-Part Recovery Platform</span>
          <span className="flex items-center gap-4">
            <span>Privacy-protected coordination across verified manufacturing hubs</span>
            <button
              type="button"
              onClick={onGoAuthority}
              className="text-slate-400 hover:text-cyan-300 underline-offset-2 hover:underline cursor-pointer whitespace-nowrap"
            >
              Authority login
            </button>
          </span>
        </div>
      </footer>
    </div>
  );
};
