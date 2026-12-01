import type { Metadata } from 'next';
import { BRAND } from '@/lib/brand';
import localFont from 'next/font/local';
import '../globals.css';
import { Toaster } from "@/components/ui/toaster";
import { NextIntlClientProvider } from 'next-intl';
import { getMessages } from 'next-intl/server';

const geistSans = localFont({
    variable: "--font-geist-sans",
    src: '../fonts/Geist-latin.woff2',
    weight: '100 900',
    display: 'swap',
});

const geistMono = localFont({
    variable: "--font-geist-mono",
    src: '../fonts/GeistMono-latin.woff2',
    weight: '100 900',
    display: 'swap',
});

export const metadata: Metadata = {
    title: BRAND.name,
    description: BRAND.description,
    icons: {
        icon: BRAND.icon,
        shortcut: BRAND.icon,
        apple: BRAND.icon,
    },
};

export default async function RootLayout({
    children,
    params,
}: Readonly<{
    children: React.ReactNode;
    params: Promise<{ locale: string }>;
}>) {
    const { locale } = await params;
    const messages = await getMessages();

    return (
        <html lang={locale}>
            <body
                className={`${geistSans.variable} ${geistMono.variable} antialiased`}
            >
                <NextIntlClientProvider messages={messages}>
                    {children}
                    <Toaster />
                </NextIntlClientProvider>
            </body>
        </html>
    );
}
