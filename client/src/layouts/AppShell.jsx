import { useState, useEffect } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  LayoutDashboard, Users, Building, HelpCircle, FileText, KeyRound,
  Play, Award, LogOut, BookOpen, PanelLeftClose, PanelLeftOpen, Menu, X
} from 'lucide-react';
import { useAuth } from '../lib/AuthContext';
import LangSwitch from '../components/LangSwitch';

const STORAGE_KEY = 'unieval-sidebar-collapsed';

export default function AppShell() {
  const { t } = useTranslation();
  const { user, logout } = useAuth();
  const location = useLocation();

  // Desktop collapsed state (persisted)
  const [collapsed, setCollapsed] = useState(() => {
    try { return localStorage.getItem(STORAGE_KEY) === '1'; } catch { return false; }
  });

  // Mobile drawer open state
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    try { localStorage.setItem(STORAGE_KEY, collapsed ? '1' : '0'); } catch {}
  }, [collapsed]);

  // Close mobile drawer on route change
  useEffect(() => { setMobileOpen(false); }, [location.pathname]);

  const nav = [
    { to: '/app', end: true, icon: LayoutDashboard, label: t('dashboard.modulesTitle', 'Dashboard') },
    ...(user.role === 'ADMIN' ? [
      { to: '/app/admin/users', icon: Users, label: t('admin.users', 'Users') },
      { to: '/app/admin/academic', icon: Building, label: t('admin.academic', 'Academic Management') },
    ] : []),
    ...(user.role === 'PROFESSOR' ? [
      { to: '/app/classes', icon: Users, label: t('dashboard.mClasses', 'My Classes') },
      { to: '/app/courses', icon: BookOpen, label: t('dashboard.mCourses', 'Courses') },
      { to: '/app/questions', icon: HelpCircle, label: t('dashboard.mQuestions', 'Question Bank') },
      { to: '/app/exams', icon: FileText, label: t('dashboard.mExams', 'Exams') },
    ] : []),
    ...(user.role === 'STUDENT' ? [
      { to: '/app/student/classes', icon: Users, label: t('dashboard.mMyClasses', 'My Classes') },
      { to: '/app/exams/join', icon: KeyRound, label: t('dashboard.mJoin', 'Join Exam') },
      { to: '/app/exams/take', icon: Play, label: t('dashboard.mTake', 'My Exams') },
      { to: '/app/results', icon: Award, label: t('dashboard.mResults', 'Results') },
    ] : []),
  ];

  const initials = `${user.firstName?.[0] || ''}${user.lastName?.[0] || ''}`.toUpperCase() || 'U';

  /* collapsed == true only matters on md+ screens; on mobile, sidebar is hidden */
  const isCollapsedDesktop = collapsed;

  return (
    <div className="relative min-h-screen bg-surface selection:bg-gblue-tint selection:text-gblue">

      {/* ===== MOBILE DRAWER OVERLAY (only mounts when open) ===== */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 md:hidden">
          <div
            className="absolute inset-0 bg-black/40 backdrop-blur-xs animate-fade-in"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="absolute inset-y-0 start-0 flex w-72 flex-col bg-white shadow-google-lg animate-slide-in-left">
            {/* Drawer Brand Header */}
            <div className="flex items-center justify-between px-5 py-4 border-b border-line/60">
              <div className="flex items-center gap-3">
                <img src="/logo-emblem.png" alt="UniEval" className="h-9 w-9 object-contain" />
                <div className="flex flex-col">
                  <span className="font-sans text-base font-bold tracking-tight text-ink flex items-center gap-1">
                    <span className="text-gblue">Uni</span><span className="text-gred">E</span><span className="text-gyellow">v</span><span className="text-ggreen">al</span>
                  </span>
                  <span className="inline-flex w-fit items-center rounded-full bg-gblue-tint px-2 py-0.5 text-[10px] font-semibold text-gblue">
                    {t(`roles.${user.role}`)}
                  </span>
                </div>
              </div>
              <button
                onClick={() => setMobileOpen(false)}
                className="rounded-full p-1.5 text-ink-soft hover:bg-surface-alt hover:text-ink transition-colors"
                aria-label="Close menu"
              >
                <X size={18} />
              </button>
            </div>

            {/* Drawer Nav */}
            <nav className="flex-1 overflow-y-auto px-3 py-3 space-y-1" aria-label="Mobile Navigation">
              <div className="px-4 pt-1 pb-1 text-[11px] font-semibold uppercase tracking-wider text-ink-faint">
                Menu
              </div>
              {nav.map(({ to, end, icon: Icon, label }) => (
                <NavLink
                  key={to}
                  to={to}
                  end={end}
                  className={({ isActive }) =>
                    `group flex items-center gap-3.5 rounded-full px-4 py-2.5 text-sm font-medium transition-all duration-200 ease-google ${
                      isActive
                        ? 'bg-gblue-tint text-gblue font-semibold shadow-2xs'
                        : 'text-ink-soft hover:bg-slate-100/90 hover:text-ink'
                    }`
                  }
                  onClick={() => setMobileOpen(false)}
                >
                  <Icon size={18} aria-hidden="true" className="shrink-0" />
                  <span className="truncate">{label}</span>
                </NavLink>
              ))}
            </nav>

            {/* Drawer Footer */}
            <div className="space-y-3 border-t border-line/70 p-4">
              <LangSwitch />
              <div className="flex items-center gap-3 rounded-2xl border border-line bg-surface p-2.5 shadow-2xs">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gblue font-sans text-xs font-bold text-white shadow-xs">
                  {initials}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="truncate font-sans text-xs font-bold text-ink">{user.firstName} {user.lastName}</div>
                  <div className="truncate text-[11px] text-ink-soft font-mono" title={user.email}>{user.email}</div>
                </div>
              </div>
            </div>
          </aside>
        </div>
      )}

      {/* ===== MAIN GRID (single DOM, responsive) ===== */}
      <div
        className="min-h-screen md:grid transition-[grid-template-columns] duration-300 ease-google"
        style={{ gridTemplateColumns: `${isCollapsedDesktop ? '4.5rem' : '16.5rem'} 1fr` }}
      >
        {/* ---- DESKTOP SIDEBAR (hidden on mobile via CSS) ---- */}
        <aside className="hidden relative z-20 md:sticky md:top-0 md:flex md:h-screen md:flex-col border-e border-line bg-white overflow-hidden transition-[width] duration-300 ease-google">
          {/* Brand */}
          <div className={`flex border-b border-line/60 transition-all duration-300 ease-google ${isCollapsedDesktop ? 'flex-col items-center gap-2 px-2 py-3' : 'items-center justify-between px-4 py-3.5'}`}>
            <div className={`flex items-center ${isCollapsedDesktop ? '' : 'gap-2.5 min-w-0'}`}>
              <img src="/logo-emblem.png" alt="UniEval" className="h-9 w-9 object-contain shrink-0" />
              {!isCollapsedDesktop && (
                <div className="flex flex-col min-w-0">
                  <span className="font-sans text-base font-bold tracking-tight text-ink flex items-center gap-1 whitespace-nowrap">
                    <span className="text-gblue">Uni</span><span className="text-gred">E</span><span className="text-gyellow">v</span><span className="text-ggreen">al</span>
                  </span>
                  <span className="inline-flex w-fit items-center rounded-full bg-gblue-tint px-2 py-0.5 text-[10px] font-semibold text-gblue">
                    {t(`roles.${user.role}`)}
                  </span>
                </div>
              )}
            </div>
            <button
              type="button"
              onClick={() => setCollapsed(c => !c)}
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-ink-soft hover:bg-gblue-tint hover:text-gblue transition-colors"
              title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            >
              {collapsed ? <PanelLeftOpen size={18} /> : <PanelLeftClose size={18} />}
            </button>
          </div>

          {/* Nav */}
          <nav className={`flex-1 overflow-y-auto py-3 ${isCollapsedDesktop ? 'px-1.5 space-y-1.5' : 'px-3 space-y-1'}`} aria-label="Main Navigation">
            {!isCollapsedDesktop && (
              <div className="px-4 pt-1 pb-1 text-[11px] font-semibold uppercase tracking-wider text-ink-faint">
                Menu
              </div>
            )}
            {nav.map(({ to, end, icon: Icon, label }) => (
              <NavLink
                key={to}
                to={to}
                end={end}
                className={({ isActive }) =>
                  isCollapsedDesktop
                    ? `group flex items-center justify-center w-11 h-11 mx-auto rounded-full text-sm font-medium transition-all duration-200 ease-google ${
                        isActive
                          ? 'bg-gblue-tint text-gblue font-semibold shadow-2xs'
                          : 'text-ink-soft hover:bg-slate-100/90 hover:text-ink'
                      }`
                    : `group flex items-center gap-3.5 rounded-full px-4 py-2.5 text-sm font-medium transition-all duration-200 ease-google ${
                        isActive
                          ? 'bg-gblue-tint text-gblue font-semibold shadow-2xs'
                          : 'text-ink-soft hover:bg-slate-100/90 hover:text-ink'
                      }`
                }
                title={isCollapsedDesktop ? label : undefined}
              >
                <Icon size={18} aria-hidden="true" className="shrink-0 transition-transform duration-200 group-hover:scale-105" />
                {!isCollapsedDesktop && <span className="truncate">{label}</span>}
              </NavLink>
            ))}
          </nav>

          {/* Footer */}
          <div className={`space-y-3 border-t border-line/70 ${isCollapsedDesktop ? 'p-2' : 'p-4'}`}>
            {!isCollapsedDesktop && (
              <div className="flex items-center justify-between">
                <LangSwitch />
              </div>
            )}
            {isCollapsedDesktop ? (
              <div className="flex flex-col items-center gap-2">
                <div
                  className="flex h-10 w-10 items-center justify-center rounded-full bg-gblue font-sans text-xs font-bold text-white shadow-xs cursor-default"
                  title={`${user.firstName} ${user.lastName}\n${user.email}`}
                >
                  {initials}
                </div>
                <button
                  onClick={logout}
                  className="flex h-10 w-10 items-center justify-center rounded-full text-gred hover:bg-gred-tint transition-colors"
                  title={t('common.logout')}
                >
                  <LogOut size={16} />
                </button>
              </div>
            ) : (
              <>
                <div className="flex items-center gap-3 rounded-2xl border border-line bg-surface p-2.5 shadow-2xs">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gblue font-sans text-xs font-bold text-white shadow-xs">
                    {initials}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-sans text-xs font-bold text-ink">{user.firstName} {user.lastName}</div>
                    <div className="truncate text-[11px] text-ink-soft font-mono" title={user.email}>{user.email}</div>
                  </div>
                </div>
                <button
                  onClick={logout}
                  className="btn-quiet w-full justify-start text-xs text-gred hover:bg-gred-tint hover:border-gred/30 transition-colors"
                >
                  <LogOut size={15} aria-hidden="true" />
                  {t('common.logout')}
                </button>
              </>
            )}
          </div>
        </aside>

        {/* ---- MAIN CONTENT ---- */}
        <div className="relative z-10 flex min-w-0 flex-col bg-surface">
          {/* Mobile Top Bar */}
          <header className="sticky top-0 z-20 flex items-center justify-between border-b border-line bg-white/95 px-4 py-3 backdrop-blur-md md:hidden shadow-2xs">
            <div className="flex items-center gap-2.5">
              <button
                onClick={() => setMobileOpen(true)}
                className="rounded-full p-1.5 text-ink-soft hover:bg-surface-alt hover:text-ink transition-colors"
                aria-label="Open menu"
              >
                <Menu size={20} />
              </button>
              <img src="/logo-emblem.png" alt="UniEval" className="h-8 w-8 object-contain" />
              <span className="font-sans text-sm font-bold tracking-tight text-ink">UniEval</span>
            </div>
            <div className="flex items-center gap-2">
              <LangSwitch />
              <button
                onClick={logout}
                className="btn-quiet p-1.5 text-gred hover:bg-gred-tint"
                title={t('common.logout')}
              >
                <LogOut size={16} />
              </button>
            </div>
          </header>

          <main id="main-content" className="flex-1 p-4 sm:p-6 lg:p-8" tabIndex="-1">
            <Outlet />
          </main>
        </div>
      </div>
    </div>
  );
}
