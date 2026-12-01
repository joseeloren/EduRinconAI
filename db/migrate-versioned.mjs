import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import postgres from 'postgres';
import { parse } from 'dotenv';

const directory=path.join(path.dirname(fileURLToPath(import.meta.url)),'migrations');
const files=['0000_baseline.sql','0001_registration.sql','0002_centre_isolation.sql','0003_operations.sql','0004_csv_user_imports.sql','0005_curriculum_groups.sql','0006_assistant_versions.sql','0007_document_ingestion.sql','0008_rag_evidence.sql','0009_learning_feedback.sql','0010_educational_analytics.sql','0011_inference_admission.sql','0012_images_ocr.sql','0013_avatar_assets.sql','0014_legacy_avatar_imports.sql','0015_avatar_legacy_corrections.sql','0016_pedagogical_library.sql','0017_pedagogical_interventions.sql','0018_pattern_thresholds.sql','0019_response_evaluation.sql','0020_personal_voices.sql','0021_password_change.sql','0022_first_password_change.sql','0023_vrm_upload_size.sql','0024_assistant_reviewers.sql','0025_classroom_assessments.sql','0026_classroom_git_assessment.sql','0027_classroom_cron_relational_assessments.sql','0028_classroom_ceiabd_assessments.sql'];
export async function migrateVersioned(url) {
    const db=postgres(url,{max:1,connect_timeout:5,onnotice:()=>{}});
    try {
        await db.begin(async tx=>{
            await tx`SELECT pg_advisory_xact_lock(5072, 2026)`;
            const [existing]=await tx`SELECT to_regclass('public.users') IS NOT NULL AS legacy`;
            const [unknown]=await tx`SELECT count(*)::int AS count FROM pg_tables WHERE schemaname='public' AND tablename<>'_app_migrations'`;
            if(!existing.legacy&&unknown.count>0)throw new Error('No se reconoce el esquema existente.');
            await tx`CREATE TABLE IF NOT EXISTS _app_migrations (name text PRIMARY KEY, sha256 text NOT NULL, mode text NOT NULL, applied_at timestamp NOT NULL DEFAULT now())`;
            for(const name of files) {
                const sql=(await fs.readFile(path.join(directory,name),'utf8')).replace(/^\uFEFF/,'').replace(/\r\n/g,'\n');
                const checksum=createHash('sha256').update(sql).digest('hex');
                const [applied]=await tx`SELECT sha256 FROM _app_migrations WHERE name=${name}`;
                if(applied){if(applied.sha256!==checksum)throw new Error('Una migración aplicada ha cambiado.');continue;}
                let mode='applied';
                if(name==='0000_baseline.sql' && existing.legacy) {
                    const required=['assistants','chats','messages','assistant_documents','document_chunks','system_settings','system_prompts','teacher_avatars','student_groups','student_group_members','teacher_group_access','assistant_group_access'];
                    for(const table of required){const [found]=await tx`SELECT to_regclass(${`public.${table}`}) IS NOT NULL AS present`;if(!found.present)throw new Error('El esquema heredado requiere revisión antes de adoptar migraciones.');}
                    mode='legacy-adopted';
                } else { await tx.unsafe(sql); await tx`SELECT set_config('search_path', 'public', true)`; }
                await tx`INSERT INTO _app_migrations (name,sha256,mode) VALUES (${name},${checksum},${mode})`;
            }
        });
    } finally {await db.end({timeout:2});}
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)) {
    try {
        const local=await fs.readFile('.env.local','utf8').then(parse).catch(()=>({}));
        await migrateVersioned(process.env.DATABASE_URL || local.DATABASE_URL);
        console.log('Migraciones versionadas verificadas y aplicadas.');
    } catch {console.error('No se pudieron aplicar las migraciones. Comprueba conexión, compatibilidad del esquema y huellas de migración.');process.exitCode=1;}
}
