'use client';
import {X} from 'lucide-react';
export function DismissibleError({children,onClose,english=false}:{children:React.ReactNode;onClose:()=>void;english?:boolean}){
 return <div role="alert" className="flex w-full items-start gap-3 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700"><div className="min-w-0 flex-1 break-words">{children}</div><button type="button" onClick={onClose} aria-label={english?'Dismiss error':'Cerrar aviso'} title={english?'Dismiss error':'Cerrar aviso'} className="shrink-0 rounded p-1 hover:bg-red-100 focus-visible:ring-2"><X className="h-4 w-4"/></button></div>;
}
