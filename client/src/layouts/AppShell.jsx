import { NavLink, Outlet } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { LayoutDashboard, Users, Building, HelpCircle, FileText, KeyRound, Play, Award, LogOut, BookOpen } from 'lucide-react';
import { useAuth } from '../lib/AuthContext';
import LangSwitch from '../components/LangSwitch';

export default function AppShell() {
  const { t } = useTranslation();
  const { user, logout } = useAuth();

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

  const link = ({ isActive }) =>
    `group flex items-center gap-3.5 rounded-full px-4 py-2.5 text-sm font-medium transition-all duration-200 ease-google ${
      isActive
        ? 'bg-gblue-tint text-gblue font-semibold shadow-2xs'
        : 'text-ink-soft hover:bg-slate-100/90 hover:text-ink'
    }`;

  const initials = `${user.firstName?.[0] || ''}${user.lastName?.[0] || ''}`.toUpperCase() || 'U';

  return (
    <div className="relative min-h-screen bg-surface md:grid md:grid-cols-[16.5rem_1fr] selection:bg-gblue-tint selection:text-gblue">
      {/* Side Navbar: Google Workspace Navigation Drawer */}
      <aside className="relative z-20 border-b border-line bg-white md:sticky md:top-0 md:flex md:h-screen md:flex-col md:border-b-0 md:border-e md:border-line">
        {/* Brand Header */}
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
        </div>

        {/* Navigation Items */}
        <nav className="flex gap-1.5 overflow-x-auto px-3 py-3 md:flex-1 md:flex-col md:space-y-1 md:overflow-y-auto md:py-4" aria-label="Main Navigation">
          <div className="hidden px-4 pt-1 pb-1 text-[11px] font-semibold uppercase tracking-wider text-ink-faint md:block">
            Menu
          </div>
          {nav.map(({ to, end, icon: Icon, label }) => (
            <NavLink key={to} to={to} end={end} className={link}>
              <Icon size={18} aria-hidden="true" className="shrink-0 transition-transform duration-200 group-hover:scale-105" />
              <span className="truncate">{label}</span>
            </NavLink>
          ))}
        </nav>

        {/* User Info & Footer */}
        <div className="hidden space-y-3 border-t border-line/70 p-4 md:block">
          <div className="flex items-center justify-between">
            <LangSwitch />
          </div>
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
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="relative z-10 flex min-w-0 flex-col bg-surface">
        <header className="sticky top-0 z-20 flex items-center justify-between border-b border-line bg-white/95 px-4 py-3 backdrop-blur-md md:hidden shadow-2xs">
          <div className="flex items-center gap-2.5">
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
  );
}
