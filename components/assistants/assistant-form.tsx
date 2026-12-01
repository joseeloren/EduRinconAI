'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Slider } from '@/components/ui/slider';
import { useTranslations,useLocale } from 'next-intl';
import {AvatarConfigurator} from './avatar-configurator';
import {defaultPresentation,type AvatarPresentation} from '@/lib/avatars/config';
import { SystemPromptManager } from './system-prompt-manager';
import {TemplateSelector} from '@/components/pedagogy/template-selector';
import type {PedagogicalBinding} from '@/lib/pedagogy/binding-config';
import { CurricularFields } from './curricular-fields';
import { ConfigurationFields,type ConfigurationFieldsValue } from './configuration-fields';

export interface AssistantFormData extends Partial<ConfigurationFieldsValue> {
    templateVersionId?:string|null;
    pedagogicalBinding?:PedagogicalBinding|null;
    baseVersionId?: string | null;
    id?: string;
    centreId?: string | null;
    courseId?: string | null;
    activityId?: string | null;
    name: string;
    description?: string;
    systemPrompt: string;
    isPublic: boolean;
    temperature: number;
    avatar?: string|null;
    avatarPresentation?:AvatarPresentation|null;
}

interface AssistantFormProps {
    initialData?: AssistantFormData;
    canChooseCentre?: boolean;
    delegatedReview?: boolean;
    defaultCentreId?:string|null;
    onSubmit: (data: AssistantFormData) => Promise<void>;
    isEditing?: boolean;
    currentUserId?: string;
}

export function AssistantForm({ initialData, onSubmit, isEditing = false, currentUserId, canChooseCentre = false, defaultCentreId, delegatedReview = false }: AssistantFormProps) {
    const [configuration,setConfiguration]=useState<ConfigurationFieldsValue>({retrievalPolicy:initialData?.retrievalPolicy??'extractive-v1',imageMode:initialData?.imageMode??'disabled',retrievalMode:initialData?.retrievalMode??'disabled',purpose:initialData?.purpose??'',level:initialData?.level??'',helpStyle:initialData?.helpStyle??'',limitations:initialData?.limitations??'',sourceNotes:initialData?.sourceNotes??'',initialMessage:initialData?.initialMessage??'Hola, soy tu asistente de aprendizaje. ¿En qué puedo ayudarte?',providerId:initialData?.providerId??'',modelId:initialData?.modelId??'',modelRevision:initialData?.modelRevision??null});
    const router = useRouter();
    const t = useTranslations('assistantForm');
    const locale=useLocale();
    const [name, setName] = useState(initialData?.name || '');
    const [description, setDescription] = useState(initialData?.description || '');
    const [systemPrompt, setSystemPrompt] = useState(initialData?.systemPrompt || '');
    const [pedagogicalBinding,setPedagogicalBinding]=useState(initialData?.pedagogicalBinding??null);
    const [templateVersionId,setTemplateVersionId]=useState<string|null|undefined>(undefined);
    const [isPublic, setIsPublic] = useState(initialData?.isPublic || false);
    const [temperature, setTemperature] = useState(initialData?.temperature ?? 0.7);
    const [avatar] = useState(initialData?.avatar??null);
    const [avatarPresentation,setAvatarPresentation]=useState<AvatarPresentation|null>(isEditing?initialData?.avatarPresentation??null:initialData?.avatarPresentation??{...defaultPresentation});
    const [centreId, setCentreId] = useState(initialData?.centreId ?? defaultCentreId??'');
    const [courseId, setCourseId] = useState(initialData?.courseId ?? '');
    const [activityId, setActivityId] = useState(initialData?.activityId ?? '');
    const [centres, setCentres] = useState<{ id: string; name: string }[]>([]);
    useEffect(() => { if (canChooseCentre) fetch('/api/catalogue').then(r => r.json()).then(data => setCentres(data.centres ?? [])).catch(() => setCentres([])); }, [canChooseCentre]);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setLoading(true);
        setError('');

        if (!name.trim()) {
            setError(t('errorNameRequired') || 'Name is required');
            setLoading(false);
            return;
        }

        if (!systemPrompt.trim()) {
            setError(t('errorSystemPromptRequired') || 'System prompt is required');
            setLoading(false);
            return;
        }

        try {
            await onSubmit({
                id: initialData?.id,
                baseVersionId: initialData?.baseVersionId,
                ...configuration,
                ...(canChooseCentre ? { centreId: centreId || null } : {}),
                name,
                courseId: courseId || null,
                activityId: activityId || null,
                description,
                systemPrompt,
                templateVersionId,
                isPublic,
                temperature,
                avatar,avatarPresentation,
            });
        } catch (error) {
            // Next.js redirect() throws a special error that should not be caught
            // Check if it's a Next.js redirect error (NEXT_REDIRECT)
            if (error && typeof error === 'object' && 'digest' in error &&
                typeof (error as any).digest === 'string' &&
                (error as any).digest.includes('NEXT_REDIRECT')) {
                // This is a redirect, not a real error - rethrow it
                throw error;
            }

            console.error('Error submitting form:', error);
            setError(error instanceof Error ? error.message : t('errorSaving'));
        } finally {
            setLoading(false);
        }
    };

    return (
        <form onSubmit={handleSubmit}>
            <Card>
                <CardHeader>
                    <CardTitle>{isEditing ? t('editTitle') : t('createTitle')}</CardTitle>
                    <CardDescription>
                        {isEditing
                            ? t('editDescription')
                            : t('createDescription')}
                    </CardDescription>
                </CardHeader>
                <CardContent className="space-y-6">
                    {canChooseCentre && <label className="block">Centro del asistente<select value={centreId} onChange={e => {setCentreId(e.target.value);setCourseId('');setActivityId('');}} disabled={Boolean(initialData?.centreId)} className="block w-full border rounded p-2"><option value="">Sin centro: solo administración</option>{centres.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select><span className="text-sm text-gray-600">Los recursos con centro no se trasladan entre centros. Para reclasificar contenido, crea una copia revisada.</span></label>}
                    {error && <p className="text-red-500 text-sm">{error}</p>}
                    {!delegatedReview && <CurricularFields centreId={canChooseCentre ? centreId || null : undefined} courseId={courseId} activityId={activityId} onChange={(course,activity)=>{setCourseId(course);setActivityId(activity);}} />}
                    <ConfigurationFields value={configuration} onChange={setConfiguration} />
                    {!delegatedReview && <TemplateSelector locale={locale} centreId={centreId||null} assistantId={initialData?.id} binding={pedagogicalBinding} prompt={systemPrompt} onSelect={value=>{setPedagogicalBinding(value);setTemplateVersionId(value.versionId);setSystemPrompt(value.config.content);}} onRemove={()=>{setPedagogicalBinding(null);setTemplateVersionId(null);}}/>}
                    {/* Nombre */}
                    <div className="space-y-2">
                        <Label htmlFor="name">{t('nameLabel')}</Label>
                        <Input
                            id="name"
                            value={name}
                            onChange={(e) => setName(e.target.value)}
                            placeholder={t('namePlaceholder')}
                            required
                        />
                    </div>

                    {/* Descripción */}
                    <div className="space-y-2">
                        <Label htmlFor="description">{t('descriptionLabel')}</Label>
                        <Textarea
                            id="description"
                            value={description}
                            onChange={(e) => setDescription(e.target.value)}
                            placeholder={t('descriptionPlaceholder')}
                            rows={3}
                        />
                    </div>

                    {/* System Prompt */}
                    <div className="space-y-2">
                        <div className="flex justify-between items-end">
                            <Label htmlFor="systemPrompt">{t('systemPromptLabel')}</Label>
                            <SystemPromptManager
                                currentPrompt={systemPrompt}
                                onSelectPrompt={value=>{setSystemPrompt(value);setPedagogicalBinding(null);setTemplateVersionId(null);}}
                                currentUserId={currentUserId}
                            />
                        </div>
                        <Textarea
                            id="systemPrompt"
                            value={systemPrompt}
                            onChange={(e) => setSystemPrompt(e.target.value)}
                            placeholder={t('systemPromptPlaceholder')}
                            rows={8}
                            required
                        />
                        <p className="text-sm text-muted-foreground">
                            {t('systemPromptHelp')}
                        </p>
                    </div>

                    {/* Temperatura */}
                    <div className="space-y-2">
                        <div className="flex items-center justify-between">
                            <Label htmlFor="temperature">{t('temperatureLabel')}</Label>
                            <span className="text-sm font-medium">{temperature.toFixed(1)}</span>
                        </div>
                        <Slider
                            id="temperature"
                            min={0}
                            max={1}
                            step={0.1}
                            value={[temperature ?? 0.7]}
                            onValueChange={([value]) => setTemperature(value)}
                        />
                        <p className="text-sm text-muted-foreground">
                            {t('temperatureHelp')}
                        </p>
                    </div>

                    {/* Público */}
                    <div className="flex items-center space-x-2">
                        <Checkbox
                            id="isPublic"
                            checked={isPublic}
                            disabled={delegatedReview}
                            onCheckedChange={(checked) =>
                                setIsPublic(checked as boolean)
                            }
                        />
                        <div className="space-y-1">
                            <Label htmlFor="isPublic" className="cursor-pointer">
                                {t('isPublicLabel')}
                            </Label>
                            <p className="text-sm text-muted-foreground">
                                {t('isPublicHelp')}
                            </p>
                        </div>
                    </div>

                    {/* Avatar 3D */}
                    <AvatarConfigurator currentUserId={currentUserId} value={avatarPresentation} onChange={setAvatarPresentation} centreId={centreId} assistantId={initialData?.id} versionId={initialData?.baseVersionId}/>
                </CardContent>
                <CardFooter className="flex flex-col gap-4">
                    <div className="flex justify-between w-full">
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() => router.back()}
                            disabled={loading}
                        >
                            {t('cancel')}
                        </Button>
                        <Button type="submit" disabled={loading}>
                            {loading ? t('saving') : isEditing ? t('saveChanges') : t('createAssistant')}
                        </Button>
                    </div>
                </CardFooter>
            </Card>
        </form>
    );
}
