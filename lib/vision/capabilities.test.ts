import {describe,it,expect} from 'vitest';
import {assistantConfigSchema} from '@/lib/assistants/config';
import {historicalConfiguration} from '@/lib/assistants/upgrade-policy';
describe('Capacidad de imagen versionada',()=>{
 const old=historicalConfiguration({name:'Anterior',description:null,systemPrompt:'Texto anterior',centreId:null,courseId:null,activityId:null,isPublic:0,temperature:70,avatar:null});
 it('conserva fichas anteriores sin activar imágenes implícitamente',()=>{const {imageMode,imagePolicy,...historical}=old;const config=assistantConfigSchema.parse(historical);expect(config.imageMode).toBe('disabled');expect(config.imagePolicy).toBe('ocr-local-v1');expect('imageMode' in historical).toBe(false);});
 it('solo permite la capacidad OCR declarada y una política conocida',()=>{expect(assistantConfigSchema.safeParse({...old,imageMode:'ocr'}).success).toBe(true);expect(assistantConfigSchema.safeParse({...old,imageMode:'native-vision'}).success).toBe(false);expect(assistantConfigSchema.safeParse({...old,imagePolicy:'unverified'}).success).toBe(false);});
});
