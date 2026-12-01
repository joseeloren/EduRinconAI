import fs from 'node:fs';
import {parse} from 'dotenv';
const profileModule=await import('../../lib/inference/rtx-profile.ts');const {rtxRuntimeProfile}=profileModule.default??profileModule;
const file=process.argv[2];if(!file){console.error('Indica un archivo privado de variables RTX; no se usará .env.local automáticamente.');process.exit(1);}
try{const env=parse(fs.readFileSync(file));rtxRuntimeProfile(env);if(!/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(env.RTX_MODEL_ID??''))throw Error('Modelo inválido');if(!/^[A-Za-z0-9_-]{3,100}$/.test(env.RTX_SERVED_MODEL??''))throw Error('Alias inválido');if((env.RTX_LLM_API_KEY??'').length<32)throw Error('Configura clave privada de 32 caracteres o más');console.log('Perfil estático válido. No confirma acceso, licencia, compatibilidad Blackwell/modelo ni capacidad. No se ha desplegado nada.');}catch(e){console.error(e.message);process.exitCode=1;}
