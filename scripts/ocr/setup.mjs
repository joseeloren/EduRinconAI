import {spawnSync} from 'node:child_process';
const result=spawnSync(process.env.PYTHON||'python3',['scripts/ocr/install-vision.py'],{stdio:'inherit',windowsHide:true});
if(result.error)throw result.error;
process.exitCode=result.status??1;
