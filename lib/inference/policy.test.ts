import {describe,it,expect} from 'vitest';
import {controlSchema,inputAllowed,admissionMessage,publicControl} from './policy';
const control={capacity:1,queueLimit:50,maxWaitMs:300000,runTimeoutMs:300000,maxOutputTokens:2048,maxInputChars:24000,paused:false,ingestionPaused:false};
describe('shared inference policy',()=>{
 it('accepts bounded conservative and proposed RTX settings',()=>{expect(controlSchema.safeParse(control).success).toBe(true);expect(controlSchema.safeParse({...control,capacity:25,maxOutputTokens:512}).success).toBe(true);});
 it('rejects unbounded resources and arbitrary settings',()=>{for(const c of [{...control,capacity:0},{...control,capacity:257},{...control,queueLimit:-1},{...control,maxWaitMs:1800001},{...control,runTimeoutMs:0},{...control,maxInputChars:100001},{...control,maxOutputTokens:8193},{...control,baseURL:'http://other'}])expect(controlSchema.safeParse(c).success).toBe(false);});
 it('bounds the whole conversation, not only the last message',()=>{expect(inputAllowed([{content:'abc'},{content:'def'}],5)).toBe(false);expect(inputAllowed([{content:'abc'},{content:'de'}],5)).toBe(true);});
 it('exposes actionable localized failure messages',()=>{expect(admissionMessage('USER_BUSY')).toContain('activa');expect(admissionMessage('QUEUE_FULL',true)).toContain('queue');expect(admissionMessage('LEASE_LOST')).toContain('Administración');expect(admissionMessage('unknown')).not.toContain('unknown');});
 it('does not leak arbitrary stored columns into public controls',()=>{expect(publicControl({capacity:1,queue_limit:2,max_wait_ms:1000,run_timeout_ms:2000,max_output_tokens:512,max_input_chars:4000,paused:true,ingestion_paused:false,password:'private'})).toEqual({capacity:1,queueLimit:2,maxWaitMs:1000,runTimeoutMs:2000,maxOutputTokens:512,maxInputChars:4000,paused:true,ingestionPaused:false});});
});
