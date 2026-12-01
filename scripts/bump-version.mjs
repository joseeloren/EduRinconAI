import { checkGuide } from './guide-review.mjs';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = name => JSON.parse(fs.readFileSync(path.join(root, name), 'utf8').replace(/^\uFEFF/, ''));
const write = (name, value) => fs.writeFileSync(path.join(root, name), JSON.stringify(value, null, 4) + '\n');
const manifest = read('package.json');
const lock = read('package-lock.json');
const history = read('data/changelog.json');
const versionPattern = /^\d+\.\d+\.\d+$/;

function validate(requireHistory) {
    if (!versionPattern.test(manifest.version)) throw new Error('La versión debe usar el formato mayor.menor.patch.');
    if (manifest.version !== lock.version || manifest.version !== lock.packages?.['']?.version) throw new Error('package.json y package-lock.json no tienen la misma versión.');
    if (!Array.isArray(history) || (requireHistory && !history.length)) throw new Error('Falta el historial de cambios.');
    if (history.length && history[0].version !== manifest.version) throw new Error('La versión actual no coincide con la última entrada del historial.');
    const seen = new Set();
    for (const entry of history) {
        if (!versionPattern.test(entry.version) || seen.has(entry.version) || !/^\d{4}-\d{2}-\d{2}$/.test(entry.date) || !Array.isArray(entry.changes) || !entry.changes.length || entry.changes.some(change => typeof change !== 'string' || !change.trim())) throw new Error('El historial contiene una entrada inválida o duplicada.');
        seen.add(entry.version);
    }
}
try {
    const args = process.argv.slice(2);
    if (args[0] === '--check') {
        validate(true);
        checkGuide(manifest.version);
        console.log(`Versión ${manifest.version}: manifiestos, historial y guía sincronizados.`);
    } else {
        validate(false);
        const changes = args.map(value => value.trim()).filter(Boolean);
        if (!changes.length) throw new Error('Uso: npm run release:patch -- "Descripción del cambio"');
        const parts = manifest.version.split('.').map(Number);
        parts[2] += 1;
        const version = parts.join('.');
        checkGuide(version);
        const date = new Intl.DateTimeFormat('en-CA', { timeZone: 'Atlantic/Canary', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
        history.unshift({ version, date, changes });
        manifest.version = lock.version = lock.packages[''].version = version;
        write('package.json', manifest);
        write('package-lock.json', lock);
        write('data/changelog.json', history);
        console.log(`Versión ${version} registrada en el historial del administrador.`);
    }
} catch (error) {
    console.error(error.message);
    process.exitCode = 1;
}
