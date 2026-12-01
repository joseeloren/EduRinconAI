import {it,expect} from 'vitest';
import {avatarFixture} from '@/scripts/avatars/fixtures.mjs';
import {compactAvatar} from './compact';
import {reviewGlbCandidate} from './review-glb';
it('revisa la pose base sin alterar originales ni exigir los extras y morphs omitidos',async()=>{
 const original=avatarFixture(d=>{d.extras={editor:'x'.repeat(1200000)};d.meshes[0].primitives[0].targets=[{POSITION:0}];d.meshes[0].weights=[0];}),kept=Buffer.from(original),candidate=Buffer.from(compactAvatar(original));
 const result=await reviewGlbCandidate(original,candidate);expect(result.metadata.triangles).toBe(1);expect(result.metadata.morphVertices).toBe(0);expect(result.comparedAccessors).toBe(1);expect(original.equals(kept)).toBe(true);
});
it('rechaza una copia válida cuya geometría ha cambiado respecto al original',async()=>{
 const original=avatarFixture(),candidate=Buffer.from(original),at=28+candidate.readUInt32LE(12);candidate.writeFloatLE(2,at+12);
 await expect(reviewGlbCandidate(original,candidate)).rejects.toThrow('geometría');
});
it('rechaza cambios en jerarquía o materiales aunque el GLB siga siendo válido',async()=>{
 const original=avatarFixture();await expect(reviewGlbCandidate(original,avatarFixture(d=>{d.nodes[0].translation=[0,1,0];}))).rejects.toThrow('estructura');
 await expect(reviewGlbCandidate(original,avatarFixture(d=>{d.materials=[{pbrMetallicRoughness:{baseColorFactor:[1,0,0,1]}}];}))).rejects.toThrow('materiales');
});
