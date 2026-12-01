import {spawn} from 'node:child_process';
import {PersonalVoiceError} from './personal-config';
export function validateReferenceWav(bytes:Buffer){
 if(bytes.length<44||bytes.toString('ascii',0,4)!=='RIFF'||bytes.toString('ascii',8,12)!=='WAVE')throw new PersonalVoiceError(400,'Audio WAV inválido.');
 let format=false,data:Buffer|undefined;
 for(let at=12;at+8<=bytes.length;){const tag=bytes.toString('ascii',at,at+4),n=bytes.readUInt32LE(at+4);if(at+8+n>bytes.length)throw new PersonalVoiceError(400,'Audio incompleto.');
  if(tag==='fmt '&&n>=16)format=bytes.readUInt16LE(at+8)===1&&bytes.readUInt16LE(at+10)===1&&bytes.readUInt32LE(at+12)===24000&&bytes.readUInt16LE(at+22)===16;
  if(tag==='data')data=bytes.subarray(at+8,at+8+n);at+=8+n+(n%2);
 }
 if(!format||!data||data.length%2)throw new PersonalVoiceError(400,'Se requiere PCM mono de 24 kHz.');
 const durationMs=data.length/48;let energy=0,clipped=0;for(let i=0;i<data.length;i+=2){const sample=data.readInt16LE(i)/32768;energy+=sample*sample;if(Math.abs(sample)>.999)clipped++;}
 if(durationMs<3000||durationMs>30000)throw new PersonalVoiceError(400,'La muestra debe durar entre 3 y 30 segundos.');
 if(Math.sqrt(energy/(data.length/2))<.001||clipped/(data.length/2)>.1)throw new PersonalVoiceError(400,'La muestra está en silencio o demasiado saturada. Graba otra.');
 // Canonical header, without metadata or external resources.
 const wav=Buffer.alloc(44+data.length);wav.write('RIFF');wav.writeUInt32LE(wav.length-8,4);wav.write('WAVEfmt ',8);wav.writeUInt32LE(16,16);wav.writeUInt16LE(1,20);wav.writeUInt16LE(1,22);wav.writeUInt32LE(24000,24);wav.writeUInt32LE(48000,28);wav.writeUInt16LE(2,32);wav.writeUInt16LE(16,34);wav.write('data',36);wav.writeUInt32LE(data.length,40);data.copy(wav,44);
 return {bytes:wav,durationMs:Math.round(durationMs)};
}
export async function normalizeReference(input:Buffer,signal:AbortSignal){
 if(!input.length||input.length>10*1024*1024)throw new PersonalVoiceError(413,'Máximo 10 MiB de audio.');
 // Even WAV goes through the isolated decoder: no trust in extension or MIME.
 const raw=await new Promise<Buffer>((resolve,reject)=>{
  const child=spawn('ffmpeg',['-nostdin','-hide_banner','-loglevel','error','-max_alloc','67108864','-protocol_whitelist','pipe','-i','pipe:0','-t','31','-vn','-ac','1','-ar','24000','-c:a','pcm_s16le','-f','s16le','pipe:1'],{windowsHide:true,stdio:['pipe','pipe','ignore']});
  const chunks:Buffer[]=[];let size=0,error:Error|undefined;
  const stop=(e:Error)=>{error??=e;child.kill('SIGKILL');child.stdin.destroy();};
  const abort=()=>stop(new PersonalVoiceError(499,'Grabación cancelada.'));
  const timer=setTimeout(()=>stop(new PersonalVoiceError(504,'El audio tardó demasiado en procesarse.')),15000);
  signal.addEventListener('abort',abort,{once:true});
  child.stdout.on('data',(b:Buffer)=>{size+=b.length;if(size>1488000)stop(new PersonalVoiceError(400,'La muestra supera 30 segundos.'));else chunks.push(b);});
  child.stdin.on('error',()=>{});child.on('error',()=>{error=new PersonalVoiceError(503,'El conversor local de audio no está preparado.');});
  child.on('close',code=>{clearTimeout(timer);signal.removeEventListener('abort',abort);if(error)return reject(error);if(code!==0)return reject(new PersonalVoiceError(400,'No se pudo leer el audio. Utiliza WAV, MP3, M4A, OGG o WebM.'));resolve(Buffer.concat(chunks));});
  child.stdin.end(input);if(signal.aborted)abort();
 });
 const wav=Buffer.alloc(44+raw.length);wav.write('RIFF');wav.writeUInt32LE(wav.length-8,4);wav.write('WAVEfmt ',8);wav.writeUInt32LE(16,16);wav.writeUInt16LE(1,20);wav.writeUInt16LE(1,22);wav.writeUInt32LE(24000,24);wav.writeUInt32LE(48000,28);wav.writeUInt16LE(2,32);wav.writeUInt16LE(16,34);wav.write('data',36);wav.writeUInt32LE(raw.length,40);raw.copy(wav,44);
 return validateReferenceWav(wav);
}
