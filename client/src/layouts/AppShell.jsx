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
    `group flex items-center gap-3 rounded-xs px-3.5 py-2.5 text-xs font-serif transition-all duration-150 ${
      isActive
        ? 'bg-oxford text-parchment font-semibold border-l-2 border-gold shadow-xs'
        : 'text-ink-soft hover:bg-parchment-dark/60 hover:text-oxford'
    }`;

  const initials = `${user.firstName?.[0] || ''}${user.lastName?.[0] || ''}`.toUpperCase() || 'U';

  return (
    <div className="relative min-h-screen bg-paper md:grid md:grid-cols-[16.5rem_1fr] selection:bg-gold-tint selection:text-oxford">
      {/* Side Navbar: Oxford Faculty & Collegiate Portal */}
      <aside className="relative z-20 border-b border-parchment-border bg-parchment md:sticky md:top-0 md:flex md:h-screen md:flex-col md:border-b-0 md:border-e md:border-parchment-border shadow-xs">
        {/* Crest & Title Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-parchment-border/80 bg-parchment-light">
          <div className="flex items-center gap-3">
            <div className="oxford-seal">
              <GraduationCap size={20} className="text-oxford" />
            </div>
            <div>
              <span className="block font-serif text-sm font-black tracking-tight text-oxford">
                {t('app.name')}
              </span>
              <span className="inline-flex items-center rounded-xs bg-parchment-dark/70 border border-parchment-border px-2 py-0.2 font-cinzel text-[9.5px] font-bold uppercase tracking-wider text-oxford">
                {t(`roles.${user.role}`)}
              </span>
            </div>
          </div>
        </div>

        {/* Navigation Items */}
        <nav className="flex gap-1.5 overflow-x-auto px-3 py-3 md:flex-1 md:flex-col md:space-y-1 md:overflow-y-auto md:py-4" aria-label="Main Navigation">
          <div className="hidden px-3 pt-1 pb-1 font-cinzel text-[10px] font-bold uppercase tracking-[0.2em] text-ink-faint md:block">
            Collegiate Menu
          </div>
          {nav.map(({ to, end, icon: Icon, label }) => (
            <NavLink key={to} to={to} end={end} className={link}>
              <Icon size={16} aria-hidden="true" className="shrink-0 transition-transform duration-150 group-hover:scale-105" />
              <span className="truncate">{label}</span>
            </NavLink>
          ))}
        </nav>

        {/* User Info & Footer */}
        <div className="hidden space-y-3 border-t border-parchment-border p-4 bg-parchment-light md:block">
          <div className="flex items-center justify-between">
            <LangSwitch />
          </div>
          <div className="flex items-center gap-3 rounded-xs border border-parchment-border bg-white p-2.5 shadow-2xs">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xs bg-oxford font-serif text-xs font-bold text-gold border border-gold/40">
              {initials}
            </div>
            <div className="min-w-0 flex-1">
              <div className="truncate font-serif text-xs font-bold text-oxford">{user.firstName} {user.lastName}</div>
              <div className="truncate text-[10.5px] text-ink-soft font-mono" title={user.email}>{user.email}</div>
            </div>
          </div>
          <button onClick={logout} className="btn-quiet w-full justify-start text-xs text-crimson rounded-xs hover:border-crimson/40 hover:bg-crimson-tint/50 transition-colors font-serif">
            <LogOut size={14} aria-hidden="true" />
            {t('common.logout')}
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="relative z-10 flex min-w-0 flex-col bg-paper">
        <header className="sticky top-0 z-20 flex items-center justify-between border-b border-parchment-border bg-parchment/95 px-4 py-3 backdrop-blur-md md:hidden shadow-xs">
          <div className="flex items-center gap-2.5">
            <div className="oxford-seal">
              <GraduationCap size={16} className="text-oxford" />
            </div>
            <span className="font-serif text-sm font-bold text-oxford">{t('app.name')}</span>
          </div>
          <div className="flex items-center gap-2">
            <LangSwitch />
            <button onClick={logout} className="btn-quiet p-1.5 text-crimson rounded-xs hover:bg-crimson-tint" title={t('common.logout')}>
              <LogOut size={15} />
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
