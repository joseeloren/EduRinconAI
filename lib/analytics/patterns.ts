import { z } from 'zod';
import type { CohortStats } from './policy';
import {DEFAULT_THRESHOLDS,type Thresholds} from './threshold-config';

export const PATTERN_POLICY='perceived-help-patterns-v1';
export const ruleIds=['usefulness','understanding','autonomy','satisfaction','achievement'] as const;
export const patternTarget=z.object({month:z.string().regex(/^20\d{2}-(0[1-9]|1[0-2])$/),cellId:z.string().regex(/^[a-f0-9]{24}$/)}).strict();
export const patternDecision=patternTarget.extend({rule:z.enum(ruleIds),expectedRevision:z.number().int().min(0).max(10000),expectedProfileId:z.string().uuid().nullable().default(null),state:z.enum(['reviewing','action','dismissed','resolved']),note:z.string().trim().min(8).max(2000)}).strict();
export type PatternDecision=z.infer<typeof patternDecision>;
const labels={usefulness:'Utilidad percibida baja',understanding:'Comprensión percibida baja',autonomy:'Autonomía percibida baja',satisfaction:'Satisfacción baja',achievement:'Logro declarado parcial o no alcanzado'};
const actions={usefulness:'Revisar la adecuación de la actividad y los ejemplos.',understanding:'Revisar explicaciones y añadir pasos comprobables.',autonomy:'Revisar las pistas y la retirada gradual de ayuda.',satisfaction:'Contrastar la experiencia con el grupo sin atribuir causas automáticamente.',achievement:'Revisar requisitos, secuencia y criterios de finalización de la tarea.'};
/** Uses only already published, privacy-filtered items. Never infer from missing data. */
export function detectPatterns(stats:CohortStats,thresholds:Thresholds=DEFAULT_THRESHOLDS,includeInactive=false){
 if(stats.participants<5)return [];
 return ruleIds.flatMap(rule=>{
  let numerator:number,denominator:number,value:number,threshold:number,triggered:boolean;
  if(rule==='achievement'){
   const a=stats.achievement;if(!a)return [];
   numerator=(a.partly??0)+(a.no??0);denominator=numerator+(a.yes??0);
   if(!denominator)return [];value=numerator/denominator;threshold=thresholds.achievement;triggered=value>=threshold;
  }else{
   const rating=stats.ratings[rule];if(!rating||rating.mean===null||rating.rated===0)return [];
   value=rating.mean;denominator=rating.rated;numerator=rating.distribution.reduce((sum,n,i)=>sum+n*(i+1),0);threshold=thresholds[rule];triggered=value<=threshold;
  }
  return triggered||includeInactive?[{rule,label:labels[rule],suggestion:actions[rule],value,numerator,denominator,threshold,comparison:rule==='achievement'?'>=':'<=',policy:PATTERN_POLICY,active:triggered}]:[];
 });
}
