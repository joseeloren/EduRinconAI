import {describe,it,expect} from 'vitest';
import {detectPatterns,patternDecision,ruleIds} from './patterns';
import {summarizeCohort,type SessionInput} from './policy';
import {DEFAULT_THRESHOLDS} from './threshold-config';
function stats(value:number|null=2){
 const rows:SessionInput[]=Array.from({length:5},(_,i)=>({id:String(i),studentId:String(i),dimensions:{ownerId:'owner',assistantId:'assistant',centreId:'centre',cycleId:null,courseId:null,moduleId:null,activityId:null,periodId:null,groupId:null,versionId:'version',instrument:'perceived-help-v1',labels:{}},finished:true,action:'submit',answers:{usefulness:value,understanding:value,autonomy:value,satisfaction:value,achievement:'partly',comment:'',wordCloudConsent:false},events:[]}));
 return summarizeCohort(rows,[],new Set())!;
}
describe('explainable aggregate patterns',()=>{
 it('uses centre criteria without changing privacy or underlying scores',()=>{const s=stats(2),before=JSON.stringify(s);const t={...DEFAULT_THRESHOLDS,satisfaction:1,achievement:.95};expect(detectPatterns(s,t).some(i=>i.rule==='satisfaction')).toBe(false);expect(detectPatterns(s,t,true).find(i=>i.rule==='satisfaction')).toMatchObject({active:false,value:2,threshold:1});expect(JSON.stringify(s)).toBe(before);s.ratings.satisfaction=null;expect(detectPatterns(s,t,true).some(i=>i.rule==='satisfaction')).toBe(false);});
 it('generates all five rules with explicit evidence',()=>{const items=detectPatterns(stats());expect(items.map(i=>i.rule)).toEqual([...ruleIds]);expect(items[0]).toMatchObject({numerator:10,denominator:5,value:2,threshold:3});expect(items[4]).toMatchObject({numerator:5,denominator:5,value:1,threshold:.5});});
 it.each([1,2,3])('includes rating threshold %s',value=>expect(detectPatterns(stats(value))).toHaveLength(5));
 it.each([4,5,null])('does not infer low ratings from %s',value=>expect(detectPatterns(stats(value)).map(i=>i.rule)).toEqual(['achievement']));
 it('does not reverse privacy suppression',()=>{const s=stats();s.ratings={usefulness:null,understanding:null,autonomy:null,satisfaction:null};s.achievement=null;expect(detectPatterns(s)).toEqual([]);});
 it('does not infer from an entirely unratable achievement',()=>{const s=stats(null);s.achievement={yes:0,partly:0,no:0,unable:5};expect(detectPatterns(s)).toEqual([]);});
 it('includes exactly 50 percent and excludes lower proportions',()=>{const s=stats(5);s.achievement={yes:5,partly:5,no:0,unable:0};expect(detectPatterns(s)).toHaveLength(1);s.achievement.yes=6;expect(detectPatterns(s)).toEqual([]);});
 it('rejects a small cohort even if it contains scores',()=>{const s=stats();s.participants=4;expect(detectPatterns(s)).toEqual([]);});
 it('validates strict decisions, revision and trimmed reason',()=>{const valid={month:'2026-09',cellId:'a'.repeat(24),rule:'satisfaction',expectedRevision:0,state:'dismissed',note:'Contraste docente suficiente'};expect(patternDecision.safeParse(valid).success).toBe(true);for(const change of [{expectedRevision:-1},{note:'   corto  '},{state:'deleted'},{studentId:'private'},{month:'2026-13'},{cellId:'x'}])expect(patternDecision.safeParse({...valid,...change}).success).toBe(false);});
});
