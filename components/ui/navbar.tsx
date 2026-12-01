'use client';

import { Link, usePathname } from '@/i18n/navigation';
import Image from 'next/image';
import { BRAND } from '@/lib/brand';
import { Button } from '@/components/ui/button';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { GraduationCap, LogOut, User } from 'lucide-react';
import { LanguageSwitcher } from '@/components/ui/language-switcher';
import { useLocale, useTranslations } from 'next-intl';

interface NavbarProps {
    user?: {
        name: string;
        email: string;
        username?: string;
        role: 'ADMIN' | 'TEACHER' | 'STUDENT';
        mustChangePassword?: boolean;
    } | null;
}

export function Navbar({ user }: NavbarProps) {
    const t = useTranslations();
    const locale = useLocale();
    const pathname = usePathname();
    const dashboardHref = user
        ? { ADMIN: '/admin', TEACHER: '/teacher', STUDENT: '/student' }[user.role]
        : '/';

    const NAV_LINKS = {
        ADMIN: [
            { href: '/admin/users', label: t('navbar.users') },
            { href: '/admin/curriculum', label: 'Currículo y grupos' },
            { href: '/teacher', label: 'Asistentes' },
            { href: '/teacher/library', label: locale==='en'?'Library':'Biblioteca' },
            { href: '/teacher/evaluations', label: locale==='en'?'Evaluation':'Evaluación' },
            { href: '/classroom-assessments', label: 'Pruebas de aula' },
            { href: '/admin/changelog', label: 'Versiones' },
            { href: '/admin/avatars', label: 'Avatares antiguos' },
            { href: '/admin/guide', label: 'Guía de uso' },
            { href: '/admin/operations', label: 'Estado' },
            { href: '/admin/analytics', label: locale==='en'?'Indicators':'Indicadores' },
        ],
        TEACHER: [
            { href: '/teacher/evaluations', label: locale==='en'?'Evaluation':'Evaluación' },
            { href: '/classroom-assessments', label: 'Pruebas de aula' },
            { href: '/teacher/assistants/create', label: t('navbar.createAssistant') },
            { href: '/teacher/library', label: locale==='en'?'Library':'Biblioteca' },
            { href: '/teacher/curriculum', label: 'Currículo y grupos' },
            { href: '/teacher/guide', label: 'Guía de uso' },
            { href: '/teacher/analytics', label: locale==='en'?'Indicators':'Indicadores' },
        ],
        STUDENT: [
            { href: '/student', label: t('navbar.myAssistants') },
            { href: '/student/chats', label: t('navbar.history') },
            { href: '/classroom-assessments', label: 'Pruebas de aula' },
        ],
    };

    const links = user && !user.mustChangePassword ? NAV_LINKS[user.role] : [];
    const initials = user?.name
        ? user.name
            .split(' ')
            .map((n) => n[0])
            .join('')
            .toUpperCase()
            .slice(0, 2)
        : '';

    return (
        <header className="sticky top-0 z-50 w-full border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
            <div className="container mx-auto flex h-14 items-center px-4">
                {/* Logo */}
                <Link
                    href={dashboardHref}
                    aria-label={`${BRAND.name}: ${t('navbar.dashboard')}`}
                    aria-current={pathname === dashboardHref ? 'page' : undefined}
                    title={t('navbar.dashboard')}
                    className="mr-4 flex shrink-0 items-center space-x-2 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                >
                    <Image
                        src={BRAND.icon}
                        alt={BRAND.name}
                        width={32}
                        height={32}
                        className="rounded w-8 h-8 object-contain"
                        unoptimized
                    />
                    <span className="hidden whitespace-nowrap font-bold sm:inline-block">
                        {BRAND.name}
                    </span>
                </Link>

                {/* Navigation Links */}
                <nav className="flex min-w-0 flex-1 items-center gap-4 overflow-x-auto whitespace-nowrap text-sm font-medium">
                    {links.map((link) => (
                        <Link
                            key={link.href}
                            href={link.href}
                            className={`transition-colors hover:text-foreground/80 ${pathname === link.href
                                ? 'text-foreground'
                                : 'text-foreground/60'
                                }`}
                        >
                            {link.label}
                        </Link>
                    ))}
                </nav>

                {/* User Menu */}
                <div className="flex items-center space-x-4">
                    <LanguageSwitcher />
                    {user && (
                        <>
                            <span className="hidden md:inline text-sm text-muted-foreground">
                                {t('navbar.greeting')}, <span className="font-medium text-foreground">{user.name}</span>
                            </span>
                            <DropdownMenu>
                                <DropdownMenuTrigger asChild>
                                    <Button variant="ghost" className="relative h-8 w-8 rounded-full">
                                        <Avatar className="h-8 w-8">
                                            <AvatarFallback className="bg-primary text-primary-foreground">
                                                {initials}
                                            </AvatarFallback>
                                        </Avatar>
                                    </Button>
                                </DropdownMenuTrigger>
                                <DropdownMenuContent align="end">
                                    <DropdownMenuLabel>
                                        <div className="flex flex-col space-y-1">
                                            <p className="text-sm font-medium leading-none">{user.name}</p>
                                            <p className="text-xs leading-none text-muted-foreground">
                                                {user.username ?? user.name}
                                            </p>
                                            <p className="text-xs leading-none text-muted-foreground">
                                                {t(`roles.${user.role.toLowerCase()}`)}
                                            </p>
                                        </div>
                                    </DropdownMenuLabel>
                                    <DropdownMenuSeparator />
                                    <DropdownMenuItem asChild>
                                        <Link href="/account/password"><User className="mr-2 h-4 w-4" />{locale==='en'?'Change password':'Cambiar contraseña'}</Link>
                                    </DropdownMenuItem>
                                    <DropdownMenuItem onClick={() => {
                                        window.location.href = `/${locale}/signout`;
                                    }}>
                                        <LogOut className="mr-2 h-4 w-4" />
                                        {t('navbar.logout')}
                                    </DropdownMenuItem>
                                </DropdownMenuContent>
                            </DropdownMenu>
                        </>
                    )}
                </div>
            </div>
        </header>
    );
}
