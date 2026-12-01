import {it,expect} from 'vitest';
import {thresholdSchema,DEFAULT_THRESHOLDS} from './threshold-config';
it('mantiene los valores iniciales y admite límites válidos',()=>{expect(thresholdSchema.parse(DEFAULT_THRESHOLDS)).toEqual(DEFAULT_THRESHOLDS);for(const achievement of [.05,.5,.95])expect(thresholdSchema.safeParse({...DEFAULT_THRESHOLDS,achievement,satisfaction:1.1}).success).toBe(true);});
it('rechaza rangos, precisión y claves no autorizadas',()=>{for(const change of [{satisfaction:0},{usefulness:5.1},{autonomy:2.25},{achievement:0},{achievement:1},{achievement:.53},{privacyMinimum:1}])expect(thresholdSchema.safeParse({...DEFAULT_THRESHOLDS,...change}).success).toBe(false);});
