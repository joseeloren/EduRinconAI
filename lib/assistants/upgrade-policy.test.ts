import { describe,it,expect } from 'vitest';
import { historicalConfiguration,localConfiguration,modelConfiguration,sameLocalConfiguration,LEGACY_PROVIDER } from './upgrade-policy';
const row={name:'Anterior',description:'Descripción',systemPrompt:'Instrucciones existentes',centreId:null,courseId:null,activityId:null,isPublic:1,temperature:25,avatar:null};
const target={providerId:'llamacpp',modelId:'local-test',modelRevision:'sha-real'};
describe('actualización conservando configuración',()=>{
 it('marca como desconocidos los datos nunca registrados sin atribuir un modelo histórico',()=>{const old=historicalConfiguration(row);expect(old.providerId).toBe(LEGACY_PROVIDER);expect(old.modelId).toBe('modelo-no-registrado');expect(old.systemPrompt).toBe(row.systemPrompt);expect(old.temperature).toBe(0.25);expect(old.centreId).toBeNull();});
 it('solo sustituye proveedor y recuperación y mantiene ficha, ámbito y parámetros',()=>{const old={...historicalConfiguration(row),providerId:'previous',modelId:'previous-model',initialMessage:'Saludo exacto',purpose:'Objetivo'};const next=localConfiguration(old,target,[]);expect(next.initialMessage).toBe('Saludo exacto');expect(next.purpose).toBe('Objetivo');expect(next.isPublic).toBe(true);expect(next.centreId).toBeNull();expect(next.systemPrompt).toBe(old.systemPrompt);expect(next.retrievalMode).toBe('required');expect(old.providerId).toBe('previous');});
 it('compara el corpus como conjunto para no crear versiones duplicadas',()=>{const id='00000000-0000-4000-8000-000000000001';const a=localConfiguration(historicalConfiguration(row),target,[id,id]);expect(a.retrievalSources).toEqual([id]);expect(sameLocalConfiguration(a,{...a,retrievalSources:[id]})).toBe(true);expect(sameLocalConfiguration(a,{...a,modelRevision:'another'})).toBe(false);});
});

describe('cambio exclusivo del modelo',()=>{
 it('conserva modo y manifiesto aunque no se capture un corpus actual',()=>{const source='00000000-0000-4000-8000-000000000001';for(const retrievalMode of ['disabled','required'] as const){const previous={...historicalConfiguration(row),retrievalMode,retrievalSources:[source],initialMessage:'Saludo intacto'};const next=modelConfiguration(previous,target);expect(next).toEqual({...previous,...target});expect(previous.providerId).toBe(LEGACY_PROVIDER);}});
});
