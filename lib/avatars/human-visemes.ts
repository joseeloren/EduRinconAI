import {BufferAttribute, type BufferGeometry} from 'three';
import visemes from '@/data/human-visemes.json';

// MakeHuman Visemes 02 (Mika Suominen, CC0), mapped by UV to the Skin
// primitive of the pinned CharacterCreator base. Values are millidecimetres.
// https://static.makehumancommunity.org/assets/assetpacks/visemes02.html
export function addHumanVisemes(geometry:BufferGeometry){
    const count=geometry.getAttribute('position').count;
    if(count!==14517)throw Error('La malla facial no coincide con la base de visemas.');
    geometry.morphTargetsRelative=true;
    const targets=Object.entries(visemes).map(([name,entries])=>{
        const deltas=new Float32Array(count*3);
        for(let offset=0;offset<entries.length;offset+=4){
            const vertex=entries[offset]*3;
            for(let axis=0;axis<3;axis++)deltas[vertex+axis]=entries[offset+axis+1]/10000;
        }
        const attribute=new BufferAttribute(deltas,3);
        attribute.name=name;
        return attribute;
    });
    geometry.morphAttributes.position=targets;
    return targets;
}
