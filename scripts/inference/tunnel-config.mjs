/** No shell, password, identity overrides or arbitrary SSH options from a profile. */
export function tunnelArgs(input){
 if(!input||Object.keys(input).sort().join(',')!=='host,localPort,port,remotePort,user')throw Error('Perfil de túnel inválido.');
 if(typeof input.host!=='string'||!/^[a-zA-Z0-9](?:[a-zA-Z0-9.-]{0,251}[a-zA-Z0-9])?$/.test(input.host)||typeof input.user!=='string'||!/^[a-zA-Z0-9_-]{1,100}$/.test(input.user))throw Error('Destino SSH inválido.');
 for(const key of ['localPort','remotePort','port'])if(!Number.isInteger(input[key])||input[key]<1||input[key]>65535)throw Error('Puerto SSH inválido.');
 if(input.localPort<1024)throw Error('Usa un puerto local no privilegiado.');
 return ['-N','-T','-o','BatchMode=yes','-o','StrictHostKeyChecking=yes','-o','ExitOnForwardFailure=yes','-o','ConnectTimeout=15','-o','ServerAliveInterval=20','-o','ServerAliveCountMax=3','-o','LogLevel=ERROR','-L','127.0.0.1:'+input.localPort+':127.0.0.1:'+input.remotePort,'-p',String(input.port),input.user+'@'+input.host];
}
