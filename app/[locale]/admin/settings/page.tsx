'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Card, CardHeader, CardTitle, CardContent, CardDescription, CardFooter } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { Settings, Save } from 'lucide-react';
import { Navbar } from '@/components/ui/navbar';
import { useSession } from 'next-auth/react';

export default function AdminSettingsPage() {
    const { data: session, status } = useSession();
    const router = useRouter();
    const [maxInputWords, setMaxInputWords] = useState('500');
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [message, setMessage] = useState('');

    useEffect(() => {
        if (status === 'unauthenticated' || (session?.user && session.user.role !== 'ADMIN')) {
            router.push('/');
        } else if (status === 'authenticated') {
            loadSettings();
        }
    }, [status, session, router]);

    const loadSettings = async () => {
        try {
            const res = await fetch('/api/admin/settings?key=max_input_words');
            if (res.ok) {
                const data = await res.json();
                if (data.setting) {
                    setMaxInputWords(data.setting.value);
                }
            }
        } catch (error) {
            console.error('Failed to load settings:', error);
        } finally {
            setLoading(false);
        }
    };

    const handleSave = async (e: React.FormEvent) => {
        e.preventDefault();
        setSaving(true);
        setMessage('');

        try {
            const res = await fetch('/api/admin/settings', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    key: 'max_input_words',
                    value: maxInputWords,
                }),
            });

            if (res.ok) {
                setMessage('Configuración guardada correctamente.');
            } else {
                setMessage('Error al guardar la configuración.');
            }
        } catch (error) {
            console.error('Failed to save settings:', error);
            setMessage('Error al conectar con el servidor.');
        } finally {
            setSaving(false);
            setTimeout(() => setMessage(''), 3000);
        }
    };

    if (loading) {
        return (
            <div className="flex h-screen items-center justify-center">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-gray-50">
            <Navbar user={session?.user as any} />
            <main className="container mx-auto px-4 py-8">
                <div className="max-w-3xl mx-auto space-y-6">
                    <div className="flex items-center gap-3 mb-6">
                        <Settings className="w-8 h-8 text-blue-600" />
                        <h1 className="text-3xl font-bold text-gray-900">Configuración Global</h1>
                    </div>

                    <form onSubmit={handleSave}>
                        <Card>
                            <CardHeader>
                                <CardTitle>Límites del Sistema</CardTitle>
                                <CardDescription>
                                    Ajusta los parámetros generales que aplican a todos los usuarios de la plataforma.
                                </CardDescription>
                            </CardHeader>
                            <CardContent className="space-y-4">
                                <div className="space-y-2">
                                    <Label htmlFor="maxInputWords">Límite Máximo de Palabras (Input)</Label>
                                    <Input
                                        id="maxInputWords"
                                        type="number"
                                        min="1"
                                        value={maxInputWords}
                                        onChange={(e) => setMaxInputWords(e.target.value)}
                                        required
                                    />
                                    <p className="text-sm text-gray-500">
                                        Define el número máximo de palabras que un usuario puede enviar en un solo mensaje de chat. Esto previene el uso abusivo del contexto del modelo.
                                    </p>
                                </div>
                            </CardContent>
                            <CardFooter className="flex justify-end gap-4 border-t pt-6">
                                {message && (
                                    <span className={`text-sm ${message.includes('Error') ? 'text-red-600' : 'text-green-600'}`}>
                                        {message}
                                    </span>
                                )}
                                <Button type="submit" disabled={saving}>
                                    <Save className="w-4 h-4 mr-2" />
                                    {saving ? 'Guardando...' : 'Guardar Cambios'}
                                </Button>
                            </CardFooter>
                        </Card>
                    </form>
                </div>
            </main>
        </div>
    );
}
