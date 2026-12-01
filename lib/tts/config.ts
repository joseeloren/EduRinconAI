import fs from 'node:fs';
import path from 'node:path';
import {localVoice} from './catalogue';
const root=()=>path.resolve(process.env.TTS_DATA_DIR||'.local-inference/tts');
export function voiceFiles(id=''){const voice=localVoice(id);if(!voice)throw Error('VOICE_UNKNOWN');return {python:process.env.TTS_PYTHON||path.join(root(),'venv',process.platform==='win32'?'Scripts/python.exe':'bin/python'),model:path.join(root(),voice.modelId+'.onnx'),speakerId:voice.speakerId};}
export function voiceAvailable(id=''){if(process.env.TTS_ENABLED==='0'||!localVoice(id))return false;const {python,model}=voiceFiles(id);return [python,model,model+'.json',path.join(root(),localVoice(id)!.modelId==='es_ES-davefx-medium'?'manifest.json':'voices-manifest.json')].every(p=>fs.existsSync(p));}
