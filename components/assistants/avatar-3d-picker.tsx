'use client';

import { useState, useRef, useEffect } from 'react';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Upload, Loader2, UserPlus, Info, DownloadCloud, Search, Trash2, Edit2, Check, Settings, X } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogTrigger,
} from '@/components/ui/dialog';

import { Avatar3DWrapper } from '../chat/avatar-scene';

export const AVATAR_OPTIONS = [
    { value: '/models/profe.glb', label: 'Profesor Base' },
    { value: '/models/teacher.glb', label: 'Profesor Moderno' },
    { value: '/models/astronaut.glb', label: 'Astronauta' },
    { value: '/models/RobotExpressive.glb', label: 'Robot Expresivo' },
    { value: '/models/CesiumMan.glb', label: 'Hombre Cesium' },
    { value: '/models/BrainStem.glb', label: 'BrainStem' },
    { value: '/models/Soldier.glb', label: 'Soldado' },
    { value: '/models/RiggedFigure.glb', label: 'Figura (Low Poly)' },
];

interface Avatar3DPickerProps {
    value?: string;
    onChange: (value: string) => void;
}

interface TeacherAvatar {
    id: string;
    name: string;
    url: string;
}

export function Avatar3DPicker({ value, onChange }: Avatar3DPickerProps) {
    const currentValue = value || AVATAR_OPTIONS[0].value;
    const [isUploading, setIsUploading] = useState(false);
    const [uploadError, setUploadError] = useState('');
    const [isCreatorOpen, setIsCreatorOpen] = useState(false);
    const [customAvatars, setCustomAvatars] = useState<TeacherAvatar[]>([]);
    const [editingAvatarId, setEditingAvatarId] = useState<string | null>(null);
    const [editName, setEditName] = useState('');
    const fileInputRef = useRef<HTMLInputElement>(null);

    const fetchCustomAvatars = async () => {
        try {
            const res = await fetch('/api/teacher-avatars');
            if (res.ok) {
                const data = await res.json();
                setCustomAvatars(data);
            }
        } catch (error) {
            console.error('Error fetching custom avatars:', error);
        }
    };

    useEffect(() => {
        fetchCustomAvatars();
    }, []);

    // Combine static options with custom ones fetched from DB
    const customOptions = customAvatars.map(avatar => ({
        value: avatar.url,
        label: `Tuyo: ${avatar.name}`
    }));

    // Check if current value is in predefined list or DB list, else add it temporarily (so it doesn't break)
    const isInList = AVATAR_OPTIONS.some(opt => opt.value === currentValue) || customOptions.some(opt => opt.value === currentValue);
    
    const allOptions = isInList 
        ? [...AVATAR_OPTIONS, ...customOptions]
        : [...AVATAR_OPTIONS, ...customOptions, { value: currentValue, label: 'Avatar Personalizado' }];

    const uploadFile = async (file: File) => {
        setIsUploading(true);
        setUploadError('');

        const formData = new FormData();
        formData.append('file', file);

        try {
            const res = await fetch('/api/upload/avatar', {
                method: 'POST',
                body: formData,
            });

            if (!res.ok) {
                const data = await res.json();
                throw new Error(data.error || 'Error al subir el archivo');
            }

            const data = await res.json();
            if (data.success && data.url) {
                await fetchCustomAvatars(); // Refresh list to include newly uploaded avatar
                onChange(data.url);
                setIsCreatorOpen(false); // Close modal if open
            }
        } catch (error: any) {
            console.error('Upload error:', error);
            setUploadError(error.message || 'Error al subir el archivo');
        } finally {
            setIsUploading(false);
            if (fileInputRef.current) {
                fileInputRef.current.value = '';
            }
        }
    };

    // Generic upload handler from URL (useful for integrations)
    const uploadFromUrl = async (url: string, defaultName: string) => {
        setIsUploading(true);
        setUploadError('');
        try {
            const response = await fetch(url);
            const blob = await response.blob();
            const file = new File([blob], defaultName, { type: blob.type });
            await uploadFile(file);
        } catch (error: any) {
            console.error('Error fetching avatar from URL:', error);
            setUploadError('Error al descargar el avatar desde el creador.');
            setIsUploading(false);
        }
    };

    const handleUpdateName = async (id: string) => {
        if (!editName.trim()) return;
        try {
            const res = await fetch(`/api/teacher-avatars/${id}`, {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ name: editName.trim() })
            });
            if (res.ok) {
                await fetchCustomAvatars();
                setEditingAvatarId(null);
            }
        } catch (error) {
            console.error('Error updating avatar name:', error);
        }
    };

    const handleDeleteAvatar = async (id: string, url: string) => {
        if (!confirm('¿Estás seguro de que deseas eliminar este avatar de tu lista?')) return;
        try {
            const res = await fetch(`/api/teacher-avatars/${id}`, {
                method: 'DELETE'
            });
            if (res.ok) {
                await fetchCustomAvatars();
                // If the deleted avatar was currently selected, select the default one
                if (currentValue === url) {
                    onChange(AVATAR_OPTIONS[0].value);
                }
            }
        } catch (error) {
            console.error('Error deleting avatar:', error);
        }
    };

    const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0];
        if (!file) return;

        if (!file.name.toLowerCase().endsWith('.glb') && !file.name.toLowerCase().endsWith('.vrm')) {
            setUploadError('Por favor, selecciona un archivo con extensión .glb o .vrm');
            return;
        }

        await uploadFile(file);
    };

    useEffect(() => {
        const handleMessage = async (event: MessageEvent) => {
            if (event.data?.type === 'AVATAR_DOWNLOADED') {
                const { buffer, filename } = event.data;
                const file = new File([buffer], filename || 'avatar.glb');
                await uploadFile(file);
            }
        };

        window.addEventListener('message', handleMessage);
        return () => window.removeEventListener('message', handleMessage);
    }, [onChange]);

    return (
        <div className="space-y-4">
            <div className="space-y-2">
                <Label htmlFor="avatar-picker">Avatar 3D del Asistente</Label>
                <div className="flex flex-col gap-4">
                    <div className="flex flex-col sm:flex-row gap-2">
                        <Select value={currentValue} onValueChange={onChange}>
                            <SelectTrigger id="avatar-picker" className="w-full sm:w-[250px]">
                                <SelectValue placeholder="Selecciona un avatar 3D" />
                            </SelectTrigger>
                            <SelectContent>
                                {allOptions.map((option) => (
                                    <SelectItem key={option.value} value={option.value}>
                                        {option.label}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                        
                        <input 
                            type="file" 
                            accept=".glb,.vrm" 
                            ref={fileInputRef} 
                            className="hidden" 
                            onChange={handleFileChange}
                        />
                        
                        <Button 
                            type="button" 
                            variant="outline" 
                            onClick={() => fileInputRef.current?.click()}
                            disabled={isUploading}
                        >
                            {isUploading ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Upload className="w-4 h-4 mr-2" />}
                            Subir Archivo
                        </Button>
                    </div>

                    {customAvatars.length > 0 && (
                        <div className="flex justify-end">
                            <Dialog>
                                <DialogTrigger asChild>
                                    <Button type="button" variant="ghost" size="sm" className="text-muted-foreground h-8">
                                        <Settings className="w-4 h-4 mr-2" />
                                        Gestionar mis avatares subidos
                                    </Button>
                                </DialogTrigger>
                                <DialogContent>
                                    <DialogHeader>
                                        <DialogTitle>Mis Avatares Personalizados</DialogTitle>
                                        <DialogDescription>
                                            Aquí puedes renombrar o eliminar los avatares que has subido.
                                        </DialogDescription>
                                    </DialogHeader>
                                    <div className="space-y-2 mt-4 max-h-[60vh] overflow-y-auto pr-2">
                                        {customAvatars.map(avatar => (
                                            <div key={avatar.id} className="flex items-center justify-between p-2 border rounded-md bg-slate-50">
                                                {editingAvatarId === avatar.id ? (
                                                    <div className="flex items-center gap-2 flex-1 mr-2">
                                                        <Input 
                                                            value={editName}
                                                            onChange={(e) => setEditName(e.target.value)}
                                                            className="h-8 text-sm"
                                                            autoFocus
                                                            onKeyDown={(e) => {
                                                                if (e.key === 'Enter') handleUpdateName(avatar.id);
                                                                if (e.key === 'Escape') setEditingAvatarId(null);
                                                            }}
                                                        />
                                                        <Button type="button" size="icon" variant="ghost" className="h-8 w-8 text-green-600 hover:text-green-700 hover:bg-green-100" onClick={() => handleUpdateName(avatar.id)}>
                                                            <Check className="w-4 h-4" />
                                                        </Button>
                                                        <Button type="button" size="icon" variant="ghost" className="h-8 w-8 text-slate-500" onClick={() => setEditingAvatarId(null)}>
                                                            <X className="w-4 h-4" />
                                                        </Button>
                                                    </div>
                                                ) : (
                                                    <>
                                                        <span className="text-sm font-medium truncate flex-1" title={avatar.name}>{avatar.name}</span>
                                                        <div className="flex items-center gap-1 shrink-0">
                                                            <Button 
                                                                type="button" 
                                                                size="icon" 
                                                                variant="ghost" 
                                                                className="h-8 w-8 text-slate-500 hover:text-slate-800"
                                                                onClick={() => {
                                                                    setEditingAvatarId(avatar.id);
                                                                    setEditName(avatar.name);
                                                                }}
                                                            >
                                                                <Edit2 className="w-4 h-4" />
                                                            </Button>
                                                            <Button 
                                                                type="button" 
                                                                size="icon" 
                                                                variant="ghost" 
                                                                className="h-8 w-8 text-red-500 hover:text-red-700 hover:bg-red-50"
                                                                onClick={() => handleDeleteAvatar(avatar.id, avatar.url)}
                                                            >
                                                                <Trash2 className="w-4 h-4" />
                                                            </Button>
                                                        </div>
                                                    </>
                                                )}
                                            </div>
                                        ))}
                                    </div>
                                </DialogContent>
                            </Dialog>
                        </div>
                    )}

                    {/* Options wrapper */}
                    <div className="flex flex-col gap-2 w-full sm:w-auto">
                        <Dialog open={isCreatorOpen} onOpenChange={setIsCreatorOpen}>
                            <DialogTrigger asChild>
                                <Button type="button" variant="secondary" className="w-full bg-blue-50 hover:bg-blue-100 text-blue-700 border-blue-200">
                                    <UserPlus className="w-4 h-4 mr-2" />
                                    ✨ Creador Web (CharacterStudio)
                                </Button>
                            </DialogTrigger>
                            <DialogContent className="max-w-[95vw] w-full h-[95vh] max-h-[95vh] flex flex-col p-0 overflow-hidden">
                                <DialogHeader className="p-3 border-b shrink-0 bg-background z-10 flex flex-row items-center justify-between space-y-0">
                                    <div>
                                        <DialogTitle>Creador de Avatares (CharacterStudio)</DialogTitle>
                                        <DialogDescription className="text-xs mt-1">
                                            Diseña tu avatar y asegúrate de exportarlo como <strong>VRM</strong> (no como GLB, para conservar las texturas correctamente). Luego, usa el botón de la derecha para subirlo.
                                        </DialogDescription>
                                    </div>
                                    <Button 
                                        type="button" 
                                        onClick={() => fileInputRef.current?.click()}
                                        disabled={isUploading}
                                        size="sm"
                                        className="ml-4"
                                    >
                                        {isUploading ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Upload className="w-4 h-4 mr-2" />}
                                        Subir el Avatar Descargado
                                    </Button>
                                </DialogHeader>
                                <div className="flex-1 relative w-full h-full bg-slate-950">
                                    <iframe 
                                        src="/character-studio/index.html" 
                                        className="absolute inset-0 w-full h-full border-0"
                                        title="CharacterStudio"
                                        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                                    />
                                </div>
                            </DialogContent>
                        </Dialog>

                        <Dialog>
                            <DialogTrigger asChild>
                                <Button type="button" variant="outline" className="w-full text-indigo-600 hover:text-indigo-700 hover:bg-indigo-50 border-indigo-200">
                                    <Info className="w-4 h-4 mr-2" />
                                    Opción Avanzada: VRoid Studio
                                </Button>
                            </DialogTrigger>
                            <DialogContent>
                                <DialogHeader>
                                    <DialogTitle>Usa VRoid Studio (Open Source Alternativo)</DialogTitle>
                                    <DialogDescription>
                                        Si quieres crear un avatar de altísima calidad estilo anime de forma totalmente libre, te recomendamos usar <strong>VRoid Studio</strong>, el estándar de la industria.
                                    </DialogDescription>
                                </DialogHeader>
                                <div className="space-y-4 py-4 text-sm text-muted-foreground">
                                    <p>
                                        1. Descarga el programa gratuito para Windows/Mac desde <a href="https://vroid.com/en/studio" target="_blank" rel="noreferrer" className="text-blue-500 hover:underline">vroid.com/studio</a>.
                                    </p>
                                    <p>
                                        2. Crea y personaliza tu avatar con el nivel de detalle que desees.
                                    </p>
                                    <p>
                                        3. Haz clic en el botón de exportación en la esquina superior derecha y selecciona <strong>Export as VRM</strong>.
                                    </p>
                                    <p>
                                        4. Usa nuestro botón normal de <strong className="text-foreground">Subir Archivo</strong> para subir ese archivo <code>.vrm</code> que acabas de guardar. Nuestro sistema lo soporta nativamente.
                                    </p>
                                </div>
                                <div className="flex justify-end">
                                    <Button type="button" onClick={() => fileInputRef.current?.click()}>
                                        <Upload className="w-4 h-4 mr-2" /> Subir mi archivo .VRM
                                    </Button>
                                </div>
                            </DialogContent>
                        </Dialog>

                        <Dialog>
                            <DialogTrigger asChild>
                                <Button type="button" variant="outline" className="w-full text-green-600 hover:text-green-700 hover:bg-green-50 border-green-200">
                                    <Search className="w-4 h-4 mr-2" />
                                    Descargar de Repositorios Libres
                                </Button>
                            </DialogTrigger>
                            <DialogContent>
                                <DialogHeader>
                                    <DialogTitle>Repositorios de Avatares Gratuitos</DialogTitle>
                                    <DialogDescription>
                                        Si no quieres diseñar un avatar desde cero, la mejor alternativa es descargar modelos 3D que otros creadores han compartido libremente con la comunidad.
                                    </DialogDescription>
                                </DialogHeader>
                                <div className="space-y-4 py-4 text-sm text-muted-foreground">
                                    <div className="p-4 border rounded-lg bg-green-50/50">
                                        <h4 className="font-semibold text-green-800 mb-2">1. VRoid Hub (Estilo Anime)</h4>
                                        <p className="mb-2">La mayor colección de avatares estilo anime/cartoon del mundo. Muchos de ellos tienen licencias de libre uso.</p>
                                        <a href="https://hub.vroid.com/en" target="_blank" rel="noreferrer" className="text-green-600 hover:underline font-medium">👉 Explorar VRoid Hub</a>
                                        <p className="text-xs mt-2 text-muted-foreground">Nota: Filtra por modelos descargables y baja el archivo <code>.vrm</code>.</p>
                                    </div>
                                    
                                    <div className="p-4 border rounded-lg bg-blue-50/50">
                                        <h4 className="font-semibold text-blue-800 mb-2">2. Sketchfab (Realistas y Estilizados)</h4>
                                        <p className="mb-2">La plataforma líder en modelos 3D. Puedes encontrar miles de personajes gratuitos listos para descargar.</p>
                                        <a href="https://sketchfab.com/tags/avatar?features=downloadable" target="_blank" rel="noreferrer" className="text-blue-600 hover:underline font-medium">👉 Explorar Sketchfab</a>
                                        <p className="text-xs mt-2 text-muted-foreground">Nota: Busca personajes rigged (con huesos) y descarga en formato <code>.glb</code> / glTF.</p>
                                    </div>
                                </div>
                                <div className="flex justify-end pt-2 border-t">
                                    <Button type="button" onClick={() => fileInputRef.current?.click()} className="w-full sm:w-auto">
                                        <Upload className="w-4 h-4 mr-2" /> Subir Avatar Descargado
                                    </Button>
                                </div>
                            </DialogContent>
                        </Dialog>
                    </div>
                </div>
                {uploadError && <p className="text-sm text-red-500">{uploadError}</p>}
                <p className="text-sm text-muted-foreground">
                    El modelo 3D que representará a este asistente en la sala de chat interactiva.
                </p>

                {/* Avatar Preview */}
                <div className="mt-4 border rounded-xl overflow-hidden bg-slate-50 relative h-[400px] w-full max-w-sm shadow-sm">
                    <Avatar3DWrapper isSpeaking={false} modelUrl={currentValue} />
                    <div className="absolute top-2 left-2 bg-white/80 backdrop-blur px-2 py-1 text-xs font-medium rounded shadow-sm text-gray-700">
                        Vista previa
                    </div>
                </div>
            </div>
        </div>
    );
}
