import fs from 'node:fs';
import {parse} from 'dotenv';
// Match the application's precedence without printing configuration or credentials.
if(fs.existsSync('.env.local'))for(const [key,value] of Object.entries(parse(fs.readFileSync('.env.local'))))if(process.env[key]===undefined)process.env[key]=value;
