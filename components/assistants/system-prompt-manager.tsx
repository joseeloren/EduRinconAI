'use client';

import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Checkbox } from '@/components/ui/checkbox';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Save, Trash2, BookOpen } from 'lucide-react';
import { toast } from 'sonner';
import { useTranslations, useLocale } from 'next-intl';

interface SystemPrompt {
    id: string;
    title: string;
    content: string;
    isShared: number;
    teacherId: string;
    createdAt: string;
}

interface SystemPromptManagerProps {
    currentPrompt: string;
    onSelectPrompt: (prompt: string) => void;
    currentUserId?: string;
}

export function SystemPromptManager({ currentPrompt, onSelectPrompt, currentUserId }: SystemPromptManagerProps) {
    const t = useTranslations('assistantForm');
    const locale = useLocale();
    const [prompts, setPrompts] = useState<SystemPrompt[]>([]);
    const [isLoading, setIsLoading] = useState(false);
    
    // Save modal state
    const [isSaveModalOpen, setIsSaveModalOpen] = useState(false);
    const [newTitle, setNewTitle] = useState('');
    const [isShared, setIsShared] = useState(false);
    const [isSaving, setIsSaving] = useState(false);

    // Load modal state
    const [isLoadModalOpen, setIsLoadModalOpen] = useState(false);

    const fetchPrompts = async () => {
        setIsLoading(true);
        try {
            const res = await fetch('/api/system-prompts');
            if (res.ok) {
                const data = await res.json();
                setPrompts(data);
            }
        } catch (error) {
            console.error('Error fetching prompts:', error);
        } finally {
            setIsLoading(false);
        }
    };

    useEffect(() => {
        fetchPrompts();
    }, []);

    const handleSavePrompt = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!newTitle.trim() || !currentPrompt.trim()) return;

        setIsSaving(true);
        try {
            const res = await fetch('/api/system-prompts', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    title: newTitle,
                    content: currentPrompt,
                    isShared,
                }),
            });

            if (res.ok) {
                toast.success(t('templateSavedSuccess'));
                setIsSaveModalOpen(false);
                setNewTitle('');
                setIsShared(false);
                fetchPrompts();
            } else {
                toast.error(t('templateSavedError'));
            }
        } catch (error) {
            console.error(error);
            toast.error(t('networkError'));
        } finally {
            setIsSaving(false);
        }
    };

    const handleDelete = async (id: string) => {
        if (!confirm(t('confirmDeleteTemplate'))) return;

        try {
            const res = await fetch(`/api/system-prompts/${id}`, { method: 'DELETE' });
            if (res.ok) {
                toast.success(t('templateDeleted'));
                fetchPrompts();
            } else {
                toast.error(t('templateDeleteError'));
            }
        } catch (error) {
            console.error(error);
            toast.error(t('networkError'));
        }
    };

    return (
        <div className="flex flex-col sm:flex-row gap-2 mb-2 justify-end">
            <a className="text-sm underline self-center" href={`/${locale}/teacher/library`}>{locale==='en'?'Pedagogical library and rubrics':'Biblioteca pedagógica y rúbricas'}</a>
            {/* Cargar Plantilla */}
            <Dialog open={isLoadModalOpen} onOpenChange={(open) => { setIsLoadModalOpen(open); if(open) fetchPrompts(); }}>
                <DialogTrigger asChild>
                    <Button variant="outline" size="sm" type="button" className="text-blue-600 border-blue-200 hover:bg-blue-50">
                        <BookOpen className="w-4 h-4 mr-2" />
                        {t('useTemplate')}
                    </Button>
                </DialogTrigger>
                <DialogContent className="max-w-2xl max-h-[80vh] flex flex-col">
                    <DialogHeader>
                        <DialogTitle>{t('systemPromptsTitle')}</DialogTitle>
                        <DialogDescription>
                            {t('systemPromptsDesc')}
                        </DialogDescription>
                    </DialogHeader>
                    
                    <ScrollArea className="flex-1 mt-4">
                        {isLoading ? (
                            <p className="text-sm text-gray-500 text-center py-4">{t('loading')}</p>
                        ) : prompts.length === 0 ? (
                            <p className="text-sm text-gray-500 text-center py-4">{t('noTemplates')}</p>
                        ) : (
                            <div className="space-y-4 pr-4">
                                {prompts.map(prompt => (
                                    <div key={prompt.id} className="p-4 border rounded-lg bg-slate-50 relative group">
                                        <div className="flex justify-between items-start mb-2">
                                            <div>
                                                <h4 className="font-medium text-sm text-slate-900">{prompt.title}</h4>
                                                <div className="flex gap-2 mt-1">
                                                    {prompt.isShared === 1 && (
                                                        <span className="text-[10px] bg-blue-100 text-blue-700 px-2 py-0.5 rounded-full">
                                                            {t('shared')}
                                                        </span>
                                                    )}
                                                    {prompt.teacherId === currentUserId && (
                                                        <span className="text-[10px] bg-green-100 text-green-700 px-2 py-0.5 rounded-full">
                                                            {t('yours')}
                                                        </span>
                                                    )}
                                                </div>
                                            </div>
                                            <div className="flex gap-2">
                                                <Button 
                                                    size="sm" 
                                                    variant="secondary"
                                                    onClick={() => {
                                                        onSelectPrompt(prompt.content);
                                                        setIsLoadModalOpen(false);
                                                        toast.success(t('templateLoaded'));
                                                    }}
                                                >
                                                    {t('use')}
                                                </Button>
                                                {prompt.teacherId === currentUserId && (
                                                    <Button 
                                                        size="icon" 
                                                        variant="ghost" 
                                                        className="text-red-500 hover:bg-red-50"
                                                        onClick={() => handleDelete(prompt.id)}
                                                    >
                                                        <Trash2 className="w-4 h-4" />
                                                    </Button>
                                                )}
                                            </div>
                                        </div>
                                        <p className="text-xs text-slate-500 line-clamp-3 whitespace-pre-wrap font-mono bg-white p-2 border rounded">
                                            {prompt.content}
                                        </p>
                                    </div>
                                ))}
                            </div>
                        )}
                    </ScrollArea>
                </DialogContent>
            </Dialog>

            {/* Guardar Plantilla */}
            <Dialog open={isSaveModalOpen} onOpenChange={setIsSaveModalOpen}>
                <DialogTrigger asChild>
                    <Button variant="outline" size="sm" type="button" disabled={!currentPrompt.trim()} className="text-green-600 border-green-200 hover:bg-green-50">
                        <Save className="w-4 h-4 mr-2" />
                        {t('saveAsTemplate')}
                    </Button>
                </DialogTrigger>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>{t('saveTemplateTitle')}</DialogTitle>
                        <DialogDescription>
                            {t('saveTemplateDesc')}
                        </DialogDescription>
                    </DialogHeader>
                    <form onSubmit={handleSavePrompt} className="space-y-4 mt-4">
                        <div className="space-y-2">
                            <Label htmlFor="title">{t('templateTitleLabel')}</Label>
                            <Input 
                                id="title" 
                                placeholder={t('templateTitlePlaceholder')} 
                                value={newTitle}
                                onChange={e => setNewTitle(e.target.value)}
                                required
                            />
                        </div>
                        <div className="flex items-center space-x-2">
                            <Checkbox 
                                id="isShared" 
                                checked={isShared} 
                                onCheckedChange={(checked) => setIsShared(checked as boolean)}
                            />
                            <Label htmlFor="isShared" className="font-normal">
                                {t('shareWithTeachers')}
                            </Label>
                        </div>
                        <Button type="submit" className="w-full" disabled={isSaving || !newTitle.trim()}>
                            {isSaving ? t('savingTemplate') : t('saveAsTemplate')}
                        </Button>
                    </form>
                </DialogContent>
            </Dialog>
        </div>
    );
}
