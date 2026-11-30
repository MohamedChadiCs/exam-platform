import { NavLink, Outlet } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { LayoutDashboard, Users, Building, HelpCircle, FileText, KeyRound, Play, Award, LogOut, BookOpen, GraduationCap } from 'lucide-react';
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
    `group flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-all duration-200 ${
      isActive
        ? 'bg-gradient-to-r from-mark to-mark-dark text-white shadow-md shadow-mark/25 font-semibold'
        : 'text-ink-soft hover:bg-white/80 hover:text-ink hover:shadow-2xs'
    }`;

  const initials = `${user.firstName?.[0] || ''}${user.lastName?.[0] || ''}`.toUpperCase() || 'U';

  return (
    <div className="relative min-h-screen bg-gradient-to-br from-slate-50 via-indigo-50/20 to-slate-100/60 md:grid md:grid-cols-[16.5rem_1fr] selection:bg-mark-tint selection:text-mark">
      {/* Ambient background light orbs */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute -top-32 -left-32 h-96 w-96 rounded-full bg-mark/10 blur-[120px]" />
        <div className="absolute top-1/2 -right-32 h-[500px] w-[500px] rounded-full bg-indigo-400/10 blur-[130px]" />
      </div>

      {/* Side Navbar */}
      <aside className="relative z-20 border-b border-white/60 bg-white/75 backdrop-blur-2xl shadow-glass md:sticky md:top-0 md:flex md:h-screen md:flex-col md:border-b-0 md:border-e md:border-white/60">
        <div className="flex items-center justify-between px-6 py-5 border-b border-white/40">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-tr from-mark to-indigo-500 text-white shadow-md shadow-mark/30">
              <GraduationCap size={22} />
            </div>
            <div>
              <span className="block text-base font-black tracking-tight text-ink font-serif">{t('app.name')}</span>
              <span className="inline-flex items-center rounded-full bg-mark-tint/80 border border-mark/20 px-2.5 py-0.5 text-[10px] font-bold text-mark">
                {t(`roles.${user.role}`)}
              </span>
            </div>
          </div>
        </div>

        {/* Navigation Items */}
        <nav className="flex gap-1.5 overflow-x-auto px-3.5 py-3 md:flex-1 md:flex-col md:space-y-1.5 md:overflow-y-auto md:py-4" aria-label="Main Navigation">
          <div className="hidden px-3 pt-1 pb-1 text-[11px] font-bold uppercase tracking-wider text-slate-400 md:block">
            Menu
          </div>
          {nav.map(({ to, end, icon: Icon, label }) => (
            <NavLink key={to} to={to} end={end} className={link}>
              <Icon size={18} aria-hidden="true" className="shrink-0 transition-transform duration-200 group-hover:scale-110" />
              <span className="truncate">{label}</span>
            </NavLink>
          ))}
        </nav>

        {/* User Info & Footer */}
        <div className="hidden space-y-3 border-t border-white/60 p-4 bg-white/40 backdrop-blur-md md:block">
          <div className="flex items-center justify-between">
            <LangSwitch />
          </div>
          <div className="flex items-center gap-3 rounded-2xl border border-white/80 bg-white/85 p-3 shadow-2xs">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-mark-tint text-xs font-bold text-mark border border-mark/20">
              {initials}
            </div>
            <div className="min-w-0 flex-1">
              <div className="truncate text-xs font-bold text-ink">{user.firstName} {user.lastName}</div>
              <div className="truncate text-[11px] text-ink-soft font-mono" title={user.email}>{user.email}</div>
            </div>
          </div>
          <button onClick={logout} className="btn-quiet w-full justify-start text-xs text-pen rounded-xl hover:border-pen/30 hover:bg-pen-tint/60 transition-colors">
            <LogOut size={15} aria-hidden="true" />
            {t('common.logout')}
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="relative z-10 flex min-w-0 flex-col">
        <header className="sticky top-0 z-20 flex items-center justify-between border-b border-white/60 bg-white/80 px-4 py-3 backdrop-blur-2xl md:hidden shadow-xs">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-mark text-white shadow-sm shadow-mark/30">
              <GraduationCap size={18} />
            </div>
            <span className="text-sm font-bold tracking-tight text-ink font-serif">{t('app.name')}</span>
          </div>
          <div className="flex items-center gap-2">
            <LangSwitch />
            <button onClick={logout} className="btn-quiet !px-2.5 !py-1.5 text-xs text-pen rounded-lg" aria-label={t('common.logout')}>
              <LogOut size={14} aria-hidden="true" />
            </button>
          </div>
        </header>
        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 md:py-8 lg:px-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
