import type { AssistantConfig } from '@/lib/assistants/config';
import type { TemplateConfig } from '@/lib/pedagogy/config';
import { pgTable, text, timestamp, uuid, varchar, pgEnum, integer, bigserial, date, jsonb, vector, uniqueIndex, index, boolean, customType, primaryKey } from 'drizzle-orm/pg-core';
import { relations,sql } from 'drizzle-orm';

// Enums
export const userRoleEnum = pgEnum('user_role', ['ADMIN', 'TEACHER', 'STUDENT']);
export const messageRoleEnum = pgEnum('message_role', ['user', 'assistant', 'system']);

// Users Table
export const centres = pgTable('centres', {
    id: uuid('id').defaultRandom().primaryKey(),
    name: varchar('name', { length: 120 }).notNull().unique(),
});

export const professionalFamilies = pgTable('professional_families', {
    id: uuid('id').defaultRandom().primaryKey(),
    name: varchar('name', { length: 120 }).notNull().unique(),
});
export const trainingCycles = pgTable('training_cycles', {
    id: uuid('id').defaultRandom().primaryKey(),
    familyId: uuid('family_id').notNull().references(() => professionalFamilies.id, { onDelete: 'restrict' }),
    name: varchar('name', { length: 120 }).notNull(),
}, table => ({ nameIdx: uniqueIndex('cycles_family_name_unique').on(table.familyId, table.name) }));

export const courses = pgTable('courses', {
    cycleId: uuid('cycle_id').references(() => trainingCycles.id, { onDelete: 'restrict' }),
    id: uuid('id').defaultRandom().primaryKey(),
    centreId: uuid('centre_id').notNull().references(() => centres.id, { onDelete: 'restrict' }),
    name: varchar('name', { length: 120 }).notNull(),
}, table => ({ centreName: uniqueIndex('courses_centre_name_unique').on(table.centreId, table.name) }));

export const users = pgTable('users', {
    mustChangePassword: boolean('must_change_password').default(false).notNull(),
    sessionVersion: integer('session_version').default(0).notNull(),
    analyticsExcluded: boolean('analytics_excluded').default(false).notNull(),
    id: uuid('id').defaultRandom().primaryKey(),
    email: varchar('email', { length: 255 }).notNull().unique(),
    username: varchar('username', { length: 255 }).unique(),
    approvalStatus: varchar('approval_status', { length: 20 }).notNull().default('PENDING'),
    centreId: uuid('centre_id').references(() => centres.id, { onDelete: 'restrict' }),
    courseId: uuid('course_id').references(() => courses.id, { onDelete: 'restrict' }),
    name: varchar('name', { length: 255 }).notNull(),
    role: userRoleEnum('role').notNull().default('STUDENT'),
    passwordHash: text('password_hash').notNull(),
    emailVerified: timestamp('email_verified'),
    image: text('image'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// NextAuth tables
export const passwordChangeAttempts=pgTable('password_change_attempts',{
    userId:uuid('user_id').primaryKey().references(()=>users.id,{onDelete:'cascade'}),
    attempts:integer('attempts').notNull(),
    windowStartedAt:timestamp('window_started_at',{withTimezone:true}).defaultNow().notNull(),
});
export const accounts = pgTable('accounts', {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
    type: varchar('type', { length: 255 }).notNull(),
    provider: varchar('provider', { length: 255 }).notNull(),
    providerAccountId: varchar('provider_account_id', { length: 255 }).notNull(),
    refresh_token: text('refresh_token'),
    access_token: text('access_token'),
    expires_at: integer('expires_at'),
    token_type: varchar('token_type', { length: 255 }),
    scope: varchar('scope', { length: 255 }),
    id_token: text('id_token'),
    session_state: varchar('session_state', { length: 255 }),
});

export const sessions = pgTable('sessions', {
    id: uuid('id').defaultRandom().primaryKey(),
    sessionToken: varchar('session_token', { length: 255 }).notNull().unique(),
    userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
    expires: timestamp('expires').notNull(),
});

export const verificationTokens = pgTable('verification_tokens', {
    identifier: varchar('identifier', { length: 255 }).notNull(),
    token: varchar('token', { length: 255 }).notNull().unique(),
    expires: timestamp('expires').notNull(),
});

export const academicPeriods = pgTable('academic_periods', {
    id: uuid('id').defaultRandom().primaryKey(),
    centreId: uuid('centre_id').notNull().references(() => centres.id, { onDelete: 'restrict' }),
    name: varchar('name', { length: 120 }).notNull(),
    startsOn: date('starts_on').notNull(),
    endsOn: date('ends_on').notNull(),
}, table => ({ nameIdx: uniqueIndex('periods_centre_name_unique').on(table.centreId, table.name) }));
export const curricularModules = pgTable('curricular_modules', {
    id: uuid('id').defaultRandom().primaryKey(),
    courseId: uuid('course_id').notNull().references(() => courses.id, { onDelete: 'restrict' }),
    name: varchar('name', { length: 120 }).notNull(),
}, table => ({ nameIdx: uniqueIndex('modules_course_name_unique').on(table.courseId, table.name) }));
export const academicActivities = pgTable('academic_activities', {
    id: uuid('id').defaultRandom().primaryKey(),
    moduleId: uuid('module_id').notNull().references(() => curricularModules.id, { onDelete: 'restrict' }),
    periodId: uuid('period_id').notNull().references(() => academicPeriods.id, { onDelete: 'restrict' }),
    createdById: uuid('created_by_id').notNull().references(() => users.id, { onDelete: 'restrict' }),
    name: varchar('name', { length: 120 }).notNull(),
});

// Assistants Table
export const assistants = pgTable('assistants', {
    analyticsExcluded: boolean('analytics_excluded').default(false).notNull(),
    latestVersionId: uuid('latest_version_id'),
    publishedVersionId: uuid('published_version_id'),
    workflowStatus: varchar('workflow_status', {length:20}).default('DRAFT').notNull(),
    isEnabled: boolean('is_enabled').default(false).notNull(),
    courseId: uuid('course_id').references(() => courses.id, { onDelete: 'restrict' }),
    activityId: uuid('activity_id').references(() => academicActivities.id, { onDelete: 'restrict' }),
    centreId: uuid('centre_id').references(() => centres.id, { onDelete: 'restrict' }),
    id: uuid('id').defaultRandom().primaryKey(),
    name: varchar('name', { length: 255 }).notNull(),
    description: text('description'),
    systemPrompt: text('system_prompt').notNull(),
    createdById: uuid('created_by_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
    isPublic: integer('is_public').default(0).notNull(), // 0 = private, 1 = public
    temperature: integer('temperature').default(70).notNull(), // 0-100 for UI, divide by 100 for API
    avatar: varchar('avatar', { length: 255 }), // .glb model path
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
}, table => ({ centreIdx: index('assistants_centre_id_idx').on(table.centreId) }));

export const assistantVersions=pgTable('assistant_versions',{
 id:uuid('id').defaultRandom().primaryKey(),sourceVersionId:uuid('source_version_id'),changeNote:text('change_note').default('').notNull(),assistantId:uuid('assistant_id').notNull().references(()=>assistants.id,{onDelete:'restrict'}),
 number:integer('number').notNull(),config:jsonb('config').$type<AssistantConfig>().notNull(),createdById:uuid('created_by_id').notNull().references(()=>users.id,{onDelete:'restrict'}),createdAt:timestamp('created_at').defaultNow().notNull(),
},t=>({numberIdx:uniqueIndex('assistant_versions_number_unique').on(t.assistantId,t.number)}));
export const assistantReviews=pgTable('assistant_reviews',{
 id:uuid('id').defaultRandom().primaryKey(),assistantId:uuid('assistant_id').notNull().references(()=>assistants.id,{onDelete:'restrict'}),versionId:uuid('version_id').notNull().references(()=>assistantVersions.id,{onDelete:'restrict'}),actorId:uuid('actor_id').notNull().references(()=>users.id,{onDelete:'restrict'}),action:varchar('action',{length:30}).notNull(),note:text('note').notNull(),createdAt:timestamp('created_at').defaultNow().notNull(),
});

// Assistant Access (Many-to-Many: Students <-> Assistants)
export const assistantAccess = pgTable('assistant_access', {
    id: uuid('id').defaultRandom().primaryKey(),
    assistantId: uuid('assistant_id').notNull().references(() => assistants.id, { onDelete: 'cascade' }),
    userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
    grantedAt: timestamp('granted_at').defaultNow().notNull(),
    grantedById: uuid('granted_by_id').notNull().references(() => users.id),
});

export const assistantReviewers = pgTable('assistant_reviewers', {
    assistantId: uuid('assistant_id').notNull().references(() => assistants.id, { onDelete: 'cascade' }),
    teacherId: uuid('teacher_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
    grantedById: uuid('granted_by_id').notNull().references(() => users.id),
    grantedAt: timestamp('granted_at').defaultNow().notNull(),
}, t => [
    primaryKey({ columns: [t.assistantId, t.teacherId] }),
    index('assistant_reviewers_teacher_idx').on(t.teacherId, t.assistantId),
]);

// Chats Table
export const chats = pgTable('chats', {
    assistantVersionId: uuid('assistant_version_id').references(()=>assistantVersions.id,{onDelete:'restrict'}),
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
    assistantId: uuid('assistant_id').notNull().references(() => assistants.id, { onDelete: 'cascade' }),
    title: varchar('title', { length: 255 }).default('New Chat').notNull(),
    isPublic: integer('is_public').default(0).notNull(), // 0 = private, 1 = public
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// Messages Table
export const messages = pgTable('messages', {
    id: uuid('id').defaultRandom().primaryKey(),
    chatId: uuid('chat_id').notNull().references(() => chats.id, { onDelete: 'cascade' }),
    role: messageRoleEnum('role').notNull(),
    content: text('content').notNull(),
    attachments: jsonb('attachments'),
    runId: uuid('run_id'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
});

// Assistant Documents Table
export const assistantDocuments = pgTable('assistant_documents', {
    currentVersionId: uuid('current_version_id'),
    legacyStatus: varchar('legacy_status',{length:20}),
    id: uuid('id').defaultRandom().primaryKey(),
    assistantId: uuid('assistant_id').notNull().references(() => assistants.id, { onDelete: 'cascade' }),
    name: varchar('name', { length: 255 }).notNull(),
    type: varchar('type', { length: 50 }).notNull(), // 'pdf', 'docx', 'txt'
    size: integer('size'),
    status: varchar('status', { length: 20 }).default('processing').notNull(), // 'processing', 'ready', 'error'
    createdAt: timestamp('created_at').defaultNow().notNull(),
});

const privateBytes=customType<{data:Buffer}>({dataType(){return 'bytea';}});
export const documentVersions=pgTable('document_versions',{
 id:uuid('id').defaultRandom().primaryKey(),documentId:uuid('document_id').notNull().references(()=>assistantDocuments.id,{onDelete:'restrict'}),number:integer('number').notNull(),fileName:varchar('file_name',{length:255}).notNull(),sha256:varchar('sha256',{length:64}).notNull(),original:privateBytes('original').notNull(),fileType:varchar('file_type',{length:10}).notNull(),size:integer('size').notNull(),provenance:text('provenance').notNull(),authorizedById:uuid('authorized_by_id').notNull().references(()=>users.id,{onDelete:'restrict'}),modelId:text('model_id').notNull(),modelRevision:text('model_revision'),profileHash:varchar('profile_hash',{length:64}).notNull(),dimensions:integer('dimensions').default(768).notNull(),status:varchar('status',{length:20}).default('pending').notNull(),extractionComplete:boolean('extraction_complete').default(false).notNull(),extractionWarning:text('extraction_warning'),ocrData:jsonb('ocr_data'),totalChunks:integer('total_chunks').default(0).notNull(),createdAt:timestamp('created_at').defaultNow().notNull(),
},t=>({revisionIdx:uniqueIndex('document_versions_number_unique').on(t.documentId,t.number)}));
export const ingestionJobs=pgTable('ingestion_jobs',{
 id:uuid('id').defaultRandom().primaryKey(),versionId:uuid('version_id').notNull().unique().references(()=>documentVersions.id,{onDelete:'restrict'}),status:varchar('status',{length:20}).default('pending').notNull(),attempts:integer('attempts').default(0).notNull(),leaseToken:uuid('lease_token'),leaseUntil:timestamp('lease_until'),nextAttemptAt:timestamp('next_attempt_at').defaultNow().notNull(),errorCode:varchar('error_code',{length:60}),startedAt:timestamp('started_at'),finishedAt:timestamp('finished_at'),createdAt:timestamp('created_at').defaultNow().notNull(),
},t=>({queueIdx:index('ingestion_queue_idx').on(t.status,t.nextAttemptAt)}));
// Document Chunks Table (Vector Store)
export const documentChunks = pgTable('document_chunks', {
    versionId:uuid('version_id').references(()=>documentVersions.id,{onDelete:'restrict'}),
    ordinal:integer('ordinal'),
    pageNumber:integer('page_number'),
    section:text('section'),
    contentHash:varchar('content_hash',{length:64}),
    embeddingStatus:varchar('embedding_status',{length:20}).default('legacy').notNull(),
    errorCode:varchar('error_code',{length:60}),
    id: uuid('id').defaultRandom().primaryKey(),
    documentId: uuid('document_id').notNull().references(() => assistantDocuments.id, { onDelete: 'cascade' }),
    assistantId: uuid('assistant_id').notNull().references(() => assistants.id, { onDelete: 'cascade' }),
    content: text('content').notNull(),
    embedding: vector('embedding', { dimensions: 768 }),
    createdAt: timestamp('created_at').defaultNow().notNull(),
},t=>({ordinalIdx:uniqueIndex('document_chunks_version_ordinal_unique').on(t.versionId,t.ordinal)}));

// Student Groups Table
export const studentGroups = pgTable('student_groups', {
    centreId: uuid('centre_id').references(() => centres.id, { onDelete: 'restrict' }),
    courseId: uuid('course_id').references(() => courses.id, { onDelete: 'restrict' }),
    periodId: uuid('period_id').references(() => academicPeriods.id, { onDelete: 'restrict' }),
    createdById: uuid('created_by_id').references(() => users.id, { onDelete: 'restrict' }),
    isActive: boolean('is_active').default(false).notNull(),
    id: uuid('id').defaultRandom().primaryKey(),
    name: varchar('name', { length: 255 }).notNull(),
    description: text('description'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// Student Group Members (N:M Students <-> Groups)
export const studentGroupMembers = pgTable('student_group_members', {
    groupId: uuid('group_id').notNull().references(() => studentGroups.id, { onDelete: 'cascade' }),
    userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
    joinedAt: timestamp('joined_at').defaultNow().notNull(),
});

// Teacher Group Access (N:M Teachers <-> Groups)
export const teacherGroupAccess = pgTable('teacher_group_access', {
    groupId: uuid('group_id').notNull().references(() => studentGroups.id, { onDelete: 'cascade' }),
    teacherId: uuid('teacher_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
    grantedAt: timestamp('granted_at').defaultNow().notNull(),
});

// Assistant Group Access (N:M Assistants <-> Groups)
export const assistantGroupAccess = pgTable('assistant_group_access', {
    groupId: uuid('group_id').notNull().references(() => studentGroups.id, { onDelete: 'cascade' }),
    assistantId: uuid('assistant_id').notNull().references(() => assistants.id, { onDelete: 'cascade' }),
    grantedById: uuid('granted_by_id').notNull().references(() => users.id),
    grantedAt: timestamp('granted_at').defaultNow().notNull(),
});

export const systemSettings = pgTable('system_settings', {
    key: varchar('key', { length: 255 }).primaryKey(),
    value: text('value').notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// System Prompts Templates Table
export const systemPrompts = pgTable('system_prompts', {
    centreId: uuid('centre_id').references(() => centres.id, { onDelete: 'restrict' }),
    id: uuid('id').defaultRandom().primaryKey(),
    teacherId: uuid('teacher_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
    title: varchar('title', { length: 255 }).notNull(),
    content: text('content').notNull(),
    isShared: integer('is_shared').default(0).notNull(), // 0 = private, 1 = shared with other teachers
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
}, table => ({ centreIdx: index('system_prompts_centre_id_idx').on(table.centreId) }));

// Teacher Custom Avatars Table
export const teacherAvatars = pgTable('teacher_avatars', {
    id: uuid('id').defaultRandom().primaryKey(),
    teacherId: uuid('teacher_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
    name: varchar('name', { length: 255 }).notNull(),
    url: varchar('url', { length: 255 }).notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// Relations
export const usersRelations = relations(users, ({ many }) => ({
    accounts: many(accounts),
    sessions: many(sessions),
    createdAssistants: many(assistants, { relationName: 'creator' }),
    assignedAssistants: many(assistantAccess, { relationName: 'studentAssignments' }),
    grantedAssignments: many(assistantAccess, { relationName: 'granterAssignments' }),
    chats: many(chats),
    groupMemberships: many(studentGroupMembers),
    teacherGroups: many(teacherGroupAccess),
    systemPrompts: many(systemPrompts),
    teacherAvatars: many(teacherAvatars),
}));

export const accountsRelations = relations(accounts, ({ one }) => ({
    user: one(users, {
        fields: [accounts.userId],
        references: [users.id],
    }),
}));

export const sessionsRelations = relations(sessions, ({ one }) => ({
    user: one(users, {
        fields: [sessions.userId],
        references: [users.id],
    }),
}));

export const assistantsRelations = relations(assistants, ({ one, many }) => ({
    creator: one(users, {
        fields: [assistants.createdById],
        references: [users.id],
        relationName: 'creator',
    }),
    assignments: many(assistantAccess),
    chats: many(chats),
    documents: many(assistantDocuments),
}));

export const assistantDocumentsRelations = relations(assistantDocuments, ({ one, many }) => ({
    assistant: one(assistants, {
        fields: [assistantDocuments.assistantId],
        references: [assistants.id],
    }),
    chunks: many(documentChunks),
}));

export const documentChunksRelations = relations(documentChunks, ({ one }) => ({
    document: one(assistantDocuments, {
        fields: [documentChunks.documentId],
        references: [assistantDocuments.id],
    }),
    assistant: one(assistants, {
        fields: [documentChunks.assistantId],
        references: [assistants.id],
    }),
}));

export const assistantAccessRelations = relations(assistantAccess, ({ one }) => ({
    assistant: one(assistants, {
        fields: [assistantAccess.assistantId],
        references: [assistants.id],
    }),
    user: one(users, {
        fields: [assistantAccess.userId],
        references: [users.id],
        relationName: 'studentAssignments',
    }),
    grantedBy: one(users, {
        fields: [assistantAccess.grantedById],
        references: [users.id],
        relationName: 'granterAssignments',
    }),
}));

export const chatsRelations = relations(chats, ({ one, many }) => ({
    user: one(users, {
        fields: [chats.userId],
        references: [users.id],
    }),
    assistant: one(assistants, {
        fields: [chats.assistantId],
        references: [assistants.id],
    }),
    messages: many(messages),
}));

export const messagesRelations = relations(messages, ({ one }) => ({
    chat: one(chats, {
        fields: [messages.chatId],
        references: [chats.id],
    }),
}));

export const classroomAssessments = pgTable('classroom_assessments', {
    id: uuid('id').defaultRandom().primaryKey(),
    groupId: uuid('group_id').notNull().references(() => studentGroups.id, { onDelete: 'restrict' }),
    topic: text('topic').notNull(),
    revision: integer('revision').notNull().default(1),
    postOpen: boolean('post_open').notNull().default(false),
    postClosed: boolean('post_closed').notNull().default(false),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, t => [uniqueIndex('classroom_assessments_group_id_topic_revision_key').on(t.groupId, t.topic, t.revision)]);

export const classroomAssessmentResponses = pgTable('classroom_assessment_responses', {
    assessmentId: uuid('assessment_id').notNull().references(() => classroomAssessments.id, { onDelete: 'restrict' }),
    userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'restrict' }),
    participantRole: text('participant_role').notNull(),
    phase: text('phase').notNull(),
    answers: jsonb('answers').$type<number[]>().notNull(),
    score: integer('score'),
    comparison: text('comparison'),
    comment: text('comment').notNull().default(''),
    submittedAt: timestamp('submitted_at', { withTimezone: true }).notNull().defaultNow(),
}, t => [primaryKey({ columns: [t.assessmentId, t.userId, t.phase] })]);

export const studentGroupsRelations = relations(studentGroups, ({ many }) => ({
    members: many(studentGroupMembers),
    teachers: many(teacherGroupAccess),
    assistants: many(assistantGroupAccess),
}));

export const studentGroupMembersRelations = relations(studentGroupMembers, ({ one }) => ({
    group: one(studentGroups, {
        fields: [studentGroupMembers.groupId],
        references: [studentGroups.id],
    }),
    user: one(users, {
        fields: [studentGroupMembers.userId],
        references: [users.id],
    }),
}));

export const teacherGroupAccessRelations = relations(teacherGroupAccess, ({ one }) => ({
    group: one(studentGroups, {
        fields: [teacherGroupAccess.groupId],
        references: [studentGroups.id],
    }),
    teacher: one(users, {
        fields: [teacherGroupAccess.teacherId],
        references: [users.id],
    }),
}));

export const assistantGroupAccessRelations = relations(assistantGroupAccess, ({ one }) => ({
    group: one(studentGroups, {
        fields: [assistantGroupAccess.groupId],
        references: [studentGroups.id],
    }),
    assistant: one(assistants, {
        fields: [assistantGroupAccess.assistantId],
        references: [assistants.id],
    }),
    grantedBy: one(users, {
        fields: [assistantGroupAccess.grantedById],
        references: [users.id],
    }),
}));

export const systemPromptsRelations = relations(systemPrompts, ({ one }) => ({
    teacher: one(users, {
        fields: [systemPrompts.teacherId],
        references: [users.id],
    }),
}));

export const teacherAvatarsRelations = relations(teacherAvatars, ({ one }) => ({
    teacher: one(users, {
        fields: [teacherAvatars.teacherId],
        references: [users.id],
    }),
}));

// Type exports
export type User = typeof users.$inferSelect;
export type NewUser = typeof users.$inferInsert;
export type Assistant = typeof assistants.$inferSelect;
export type NewAssistant = typeof assistants.$inferInsert;
export type Chat = typeof chats.$inferSelect;
export type NewChat = typeof chats.$inferInsert;
export type Message = typeof messages.$inferSelect;
export type NewMessage = typeof messages.$inferInsert;
export type AssistantDocument = typeof assistantDocuments.$inferSelect;
export type NewAssistantDocument = typeof assistantDocuments.$inferInsert;
export type DocumentChunk = typeof documentChunks.$inferSelect;
export type NewDocumentChunk = typeof documentChunks.$inferInsert;
export type StudentGroup = typeof studentGroups.$inferSelect;
export type NewStudentGroup = typeof studentGroups.$inferInsert;
export type SystemSetting = typeof systemSettings.$inferSelect;
export type NewSystemSetting = typeof systemSettings.$inferInsert;
export type SystemPrompt = typeof systemPrompts.$inferSelect;
export type NewSystemPrompt = typeof systemPrompts.$inferInsert;
export type TeacherAvatar = typeof teacherAvatars.$inferSelect;
export type NewTeacherAvatar = typeof teacherAvatars.$inferInsert;

// Technical incidents contain no credentials or original conversation content.
export const operationalIncidents = pgTable('operational_incidents', {
    id: uuid('id').defaultRandom().primaryKey(),
    createdById: uuid('created_by_id').notNull().references(() => users.id, { onDelete: 'restrict' }),
    title: varchar('title', { length: 160 }).notNull(),
    description: text('description').notNull(),
    status: varchar('status', { length: 20 }).default('OPEN').notNull(),
    resolution: text('resolution'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    resolvedAt: timestamp('resolved_at'),
}, table => ({ createdIdx: index('operational_incidents_created_at_idx').on(table.createdAt) }));

export const csvUserImports = pgTable('csv_user_imports', {
    id: uuid('id').primaryKey(),
    actorId: uuid('actor_id').notNull().references(() => users.id, { onDelete: 'restrict' }),
    centreId: uuid('centre_id').notNull().references(() => centres.id, { onDelete: 'restrict' }),
    digest: varchar('digest', { length: 64 }).notNull(),
    approved: boolean('approved').notNull(),
    rowCount: integer('row_count').notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const assistantRuns=pgTable('assistant_runs',{
 retrieval:jsonb('retrieval'),
 id:uuid('id').defaultRandom().primaryKey(),chatId:uuid('chat_id').notNull().references(()=>chats.id,{onDelete:'cascade'}),versionId:uuid('version_id').notNull().references(()=>assistantVersions.id,{onDelete:'restrict'}),kind:varchar('kind',{length:20}).notNull(),status:varchar('status',{length:20}).notNull(),startedAt:timestamp('started_at').defaultNow().notNull(),finishedAt:timestamp('finished_at'),
});

export const learningSessions=pgTable('learning_sessions',{
 id:uuid('id').defaultRandom().primaryKey(),chatId:uuid('chat_id').notNull().unique().references(()=>chats.id,{onDelete:'cascade'}),
 studentId:uuid('student_id').notNull().references(()=>users.id,{onDelete:'cascade'}),assistantId:uuid('assistant_id').notNull().references(()=>assistants.id,{onDelete:'cascade'}),versionId:uuid('version_id').notNull().references(()=>assistantVersions.id,{onDelete:'restrict'}),
 centreId:uuid('centre_id').notNull().references(()=>centres.id,{onDelete:'restrict'}),courseId:uuid('course_id').references(()=>courses.id,{onDelete:'restrict'}),activityId:uuid('activity_id').references(()=>academicActivities.id,{onDelete:'restrict'}),moduleId:uuid('module_id').references(()=>curricularModules.id,{onDelete:'restrict'}),periodId:uuid('period_id').references(()=>academicPeriods.id,{onDelete:'restrict'}),groupIds:jsonb('group_ids').default([]).notNull(),
 instrument:varchar('instrument',{length:40}).notNull(),status:varchar('status',{length:20}).default('OPEN').notNull(),revision:integer('revision').default(0).notNull(),answers:jsonb('answers'),
 startedAt:timestamp('started_at').defaultNow().notNull(),finishedAt:timestamp('finished_at'),updatedAt:timestamp('updated_at').defaultNow().notNull(),lastSeenAt:timestamp('last_seen_at'),observedSeconds:integer('observed_seconds').default(0).notNull(),
},t=>({scopeIdx:index('learning_sessions_scope_idx').on(t.assistantId,t.centreId,t.startedAt),startedIdx:index('learning_sessions_started_idx').on(t.startedAt)}));
export const learningFeedbackRevisions=pgTable('learning_feedback_revisions',{
 id:uuid('id').defaultRandom().primaryKey(),sessionId:uuid('session_id').notNull().references(()=>learningSessions.id,{onDelete:'cascade'}),revision:integer('revision').notNull(),commandId:uuid('command_id').notNull(),action:varchar('action',{length:20}).notNull(),answers:jsonb('answers'),createdAt:timestamp('created_at').defaultNow().notNull(),
},t=>({revisionIdx:uniqueIndex('learning_feedback_revisions_session_id_revision_key').on(t.sessionId,t.revision),commandIdx:uniqueIndex('learning_feedback_revisions_session_id_command_id_key').on(t.sessionId,t.commandId)}));
export const learningEvents=pgTable('learning_events',{
 id:uuid('id').defaultRandom().primaryKey(),sessionId:uuid('session_id').notNull().references(()=>learningSessions.id,{onDelete:'cascade'}),eventKey:varchar('event_key',{length:120}).notNull(),kind:varchar('kind',{length:40}).notNull(),result:varchar('result',{length:40}),durationMs:integer('duration_ms'),observedSeconds:integer('observed_seconds').default(0).notNull(),createdAt:timestamp('created_at').defaultNow().notNull(),
},t=>({keyIdx:uniqueIndex('learning_events_session_id_event_key_key').on(t.sessionId,t.eventKey),timeIdx:index('learning_events_session_time_idx').on(t.sessionId,t.createdAt),monthIdx:index('learning_events_month_idx').on(t.createdAt,t.sessionId)}));

export const analyticsReleases=pgTable('analytics_releases',{
 id:uuid('id').defaultRandom().primaryKey(),month:varchar('month',{length:7}).notNull().unique(),policy:varchar('policy',{length:40}).notNull(),payload:jsonb('payload').notNull(),createdById:uuid('created_by_id').notNull().references(()=>users.id,{onDelete:'restrict'}),createdAt:timestamp('created_at').defaultNow().notNull(),withdrawnAt:timestamp('withdrawn_at'),
});

export const inferenceControl=pgTable('inference_control',{
 id:integer('id').primaryKey(),capacity:integer('capacity').default(1).notNull(),queueLimit:integer('queue_limit').default(50).notNull(),maxWaitMs:integer('max_wait_ms').default(300000).notNull(),runTimeoutMs:integer('run_timeout_ms').default(300000).notNull(),maxOutputTokens:integer('max_output_tokens').default(2048).notNull(),maxInputChars:integer('max_input_chars').default(24000).notNull(),paused:boolean('paused').default(false).notNull(),ingestionPaused:boolean('ingestion_paused').default(false).notNull(),updatedAt:timestamp('updated_at').defaultNow().notNull(),
});
export const inferenceRequests=pgTable('inference_requests',{
 promptTokens:integer('prompt_tokens'),completionTokens:integer('completion_tokens'),
 id:uuid('id').primaryKey(),userId:uuid('user_id').notNull().references(()=>users.id,{onDelete:'restrict'}),assistantId:uuid('assistant_id').notNull().references(()=>assistants.id,{onDelete:'restrict'}),versionId:uuid('version_id').notNull().references(()=>assistantVersions.id,{onDelete:'restrict'}),chatId:uuid('chat_id').references(()=>chats.id,{onDelete:'set null'}),runId:uuid('run_id').references(()=>assistantRuns.id,{onDelete:'set null'}),kind:varchar('kind',{length:10}).notNull(),state:varchar('state',{length:20}).notNull(),sequence:bigserial('sequence',{mode:'number'}).notNull().unique(),token:uuid('token').notNull(),routeKey:varchar('route_key',{length:64}).notNull(),routeCapacity:integer('route_capacity').default(1).notNull(),createdAt:timestamp('created_at').defaultNow().notNull(),startedAt:timestamp('started_at'),finishedAt:timestamp('finished_at'),waitUntil:timestamp('wait_until').notNull(),leaseUntil:timestamp('lease_until').notNull(),code:varchar('code',{length:40}),providerId:varchar('provider_id',{length:80}).notNull(),modelId:varchar('model_id',{length:255}).notNull(),modelRevision:text('model_revision'),
},t=>({stateIdx:index('inference_state_sequence_idx').on(t.state,t.sequence),userActive:uniqueIndex('inference_user_active_unique').on(t.userId).where(sql`${t.state} IN ('WAITING','RUNNING','STOPPING','ORPHANED')`)}));
export const inferenceAudit=pgTable('inference_audit',{
 id:uuid('id').defaultRandom().primaryKey(),actorId:uuid('actor_id').notNull().references(()=>users.id,{onDelete:'restrict'}),action:varchar('action',{length:40}).notNull(),settings:jsonb('settings').notNull(),createdAt:timestamp('created_at').defaultNow().notNull(),
});

export const chatImages=pgTable('chat_images',{
 id:uuid('id').defaultRandom().primaryKey(),chatId:uuid('chat_id').notNull().references(()=>chats.id,{onDelete:'cascade'}),runId:uuid('run_id').references(()=>assistantRuns.id,{onDelete:'set null'}),bytes:privateBytes('bytes').notNull(),originalHash:varchar('original_hash',{length:64}).notNull(),normalizedHash:varchar('normalized_hash',{length:64}).notNull(),width:integer('width').notNull(),height:integer('height').notNull(),ocr:jsonb('ocr').notNull(),createdAt:timestamp('created_at').defaultNow().notNull(),
},t=>({chatIdx:index('chat_images_chat_idx').on(t.chatId)}));

export const avatarAssets=pgTable('avatar_assets',{
 id:uuid('id').defaultRandom().primaryKey(),ownerId:uuid('owner_id').notNull().references(()=>users.id,{onDelete:'restrict'}),centreId:uuid('centre_id').references(()=>centres.id,{onDelete:'restrict'}),name:varchar('name',{length:160}).notNull(),bytes:privateBytes('bytes').notNull(),sha256:varchar('sha256',{length:64}).notNull(),metadata:jsonb('metadata').notNull(),provenance:text('provenance').notNull(),license:text('license').notNull(),retired:boolean('retired').notNull().default(false),createdAt:timestamp('created_at').defaultNow().notNull(),
});

export const avatarLegacyImports=pgTable('avatar_legacy_imports',{
 id:uuid('id').defaultRandom().primaryKey(),sourceName:varchar('source_name',{length:180}).notNull().unique(),original:privateBytes('original').notNull(),sha256:varchar('sha256',{length:64}).notNull(),originalOwnerId:uuid('original_owner_id').references(()=>users.id,{onDelete:'restrict'}),centreId:uuid('centre_id').references(()=>centres.id,{onDelete:'restrict'}),review:jsonb('review').notNull(),candidate:privateBytes('candidate'),candidateSha256:varchar('candidate_sha256',{length:64}),candidateMetadata:jsonb('candidate_metadata'),createdAt:timestamp('created_at').defaultNow().notNull(),
});
export const avatarLegacyAdoptions=pgTable('avatar_legacy_adoptions',{
 id:uuid('id').defaultRandom().primaryKey(),legacyId:uuid('legacy_id').notNull().unique().references(()=>avatarLegacyImports.id,{onDelete:'restrict'}),assetId:uuid('asset_id').notNull().unique().references(()=>avatarAssets.id,{onDelete:'restrict'}),reviewerId:uuid('reviewer_id').notNull().references(()=>users.id,{onDelete:'restrict'}),permissionNote:text('permission_note').notNull(),createdAt:timestamp('created_at').defaultNow().notNull(),
});

export const avatarLegacyCorrections=pgTable('avatar_legacy_corrections',{
 id:uuid('id').defaultRandom().primaryKey(),legacyId:uuid('legacy_id').notNull().references(()=>avatarLegacyImports.id,{onDelete:'restrict'}),revision:varchar('revision',{length:80}).notNull(),candidate:privateBytes('candidate').notNull(),sha256:varchar('sha256',{length:64}).notNull(),metadata:jsonb('metadata').notNull(),report:jsonb('report').notNull(),createdAt:timestamp('created_at').defaultNow().notNull(),
},t=>({revisionUnique:uniqueIndex('avatar_correction_revision_unique').on(t.legacyId,t.revision)}));

export const pedagogicalTemplates=pgTable('pedagogical_templates',{
 id:uuid('id').defaultRandom().primaryKey(),ownerId:uuid('owner_id').notNull().references(()=>users.id,{onDelete:'restrict'}),centreId:uuid('centre_id').references(()=>centres.id,{onDelete:'restrict'}),archived:boolean('archived').notNull().default(false),createdAt:timestamp('created_at',{withTimezone:true}).defaultNow().notNull(),
},t=>({scope:index('pedagogical_templates_scope').on(t.centreId,t.ownerId,t.createdAt)}));
export const pedagogicalTemplateVersions=pgTable('pedagogical_template_versions',{
 id:uuid('id').defaultRandom().primaryKey(),templateId:uuid('template_id').notNull().references(()=>pedagogicalTemplates.id,{onDelete:'restrict'}),number:integer('number').notNull(),config:jsonb('config').$type<TemplateConfig>().notNull(),sha256:text('sha256').notNull(),reviewerId:uuid('reviewer_id').references(()=>users.id,{onDelete:'restrict'}),createdById:uuid('created_by_id').notNull().references(()=>users.id,{onDelete:'restrict'}),createdAt:timestamp('created_at',{withTimezone:true}).defaultNow().notNull(),
},t=>({numberUnique:uniqueIndex('pedagogical_template_versions_template_id_number_key').on(t.templateId,t.number),history:index('pedagogical_template_versions_history').on(t.templateId,t.number)}));
export const pedagogicalTemplateReviews=pgTable('pedagogical_template_reviews',{
 id:uuid('id').defaultRandom().primaryKey(),versionId:uuid('version_id').notNull().unique().references(()=>pedagogicalTemplateVersions.id,{onDelete:'restrict'}),actorId:uuid('actor_id').notNull().references(()=>users.id,{onDelete:'restrict'}),decision:text('decision').notNull(),note:text('note').notNull(),createdAt:timestamp('created_at',{withTimezone:true}).defaultNow().notNull(),
});

export const pedagogicalThresholdProfiles=pgTable('pedagogical_threshold_profiles',{
 id:uuid('id').defaultRandom().primaryKey(),centreId:uuid('centre_id').notNull().references(()=>centres.id,{onDelete:'restrict'}),revision:integer('revision').notNull(),thresholds:jsonb('thresholds').notNull(),note:text('note').notNull(),actorId:uuid('actor_id').notNull().references(()=>users.id,{onDelete:'restrict'}),createdAt:timestamp('created_at',{withTimezone:true}).defaultNow().notNull(),
},t=>({revisionUnique:uniqueIndex('pedagogical_threshold_revision').on(t.centreId,t.revision)}));
export const pedagogicalInterventions=pgTable('pedagogical_interventions',{
 id:uuid('id').defaultRandom().primaryKey(),releaseId:uuid('release_id').notNull().references(()=>analyticsReleases.id,{onDelete:'restrict'}),cellId:text('cell_id').notNull(),rule:text('rule').notNull(),policy:text('policy').notNull(),revision:integer('revision').notNull(),state:text('state').notNull(),note:text('note').notNull(),actorId:uuid('actor_id').notNull().references(()=>users.id,{onDelete:'restrict'}),createdAt:timestamp('created_at',{withTimezone:true}).defaultNow().notNull(),
 profileId:uuid('profile_id').references(()=>pedagogicalThresholdProfiles.id,{onDelete:'restrict'}),thresholds:jsonb('thresholds').notNull().default({usefulness:3,understanding:3,autonomy:3,satisfaction:3,achievement:.5}),
},t=>({revisionUnique:uniqueIndex('pedagogical_intervention_revision').on(t.releaseId,t.cellId,t.rule,t.revision)}));

export const evaluationCases=pgTable('evaluation_cases',{
 id:uuid('id').defaultRandom().primaryKey(),ownerId:uuid('owner_id').notNull().references(()=>users.id,{onDelete:'restrict'}),centreId:uuid('centre_id').notNull().references(()=>centres.id,{onDelete:'restrict'}),createdAt:timestamp('created_at',{withTimezone:true}).defaultNow().notNull(),
});
export const evaluationCaseVersions=pgTable('evaluation_case_versions',{
 id:uuid('id').defaultRandom().primaryKey(),caseId:uuid('case_id').notNull().references(()=>evaluationCases.id,{onDelete:'restrict'}),number:integer('number').notNull(),content:jsonb('content').notNull(),sha256:text('sha256').notNull(),reviewerId:uuid('reviewer_id').references(()=>users.id,{onDelete:'restrict'}),createdById:uuid('created_by_id').notNull().references(()=>users.id,{onDelete:'restrict'}),createdAt:timestamp('created_at',{withTimezone:true}).defaultNow().notNull(),
},t=>({versionUnique:uniqueIndex('evaluation_case_versions_case_id_number_key').on(t.caseId,t.number)}));
export const evaluationAnswers=pgTable('evaluation_answers',{
 id:uuid('id').defaultRandom().primaryKey(),versionId:uuid('version_id').notNull().references(()=>evaluationCaseVersions.id,{onDelete:'restrict'}),number:integer('number').notNull(),response:text('response').notNull(),source:jsonb('source').notNull(),assistantVersionId:uuid('assistant_version_id').references(()=>assistantVersions.id,{onDelete:'restrict'}),createdById:uuid('created_by_id').notNull().references(()=>users.id,{onDelete:'restrict'}),createdAt:timestamp('created_at',{withTimezone:true}).defaultNow().notNull(),
},t=>({numberUnique:uniqueIndex('evaluation_answers_version_id_number_key').on(t.versionId,t.number)}));
export const evaluationReviews=pgTable('evaluation_reviews',{
 id:uuid('id').defaultRandom().primaryKey(),answerId:uuid('answer_id').notNull().references(()=>evaluationAnswers.id,{onDelete:'restrict'}),actorId:uuid('actor_id').notNull().references(()=>users.id,{onDelete:'restrict'}),revision:integer('revision').notNull(),scores:jsonb('scores').notNull(),note:text('note').notNull(),createdAt:timestamp('created_at',{withTimezone:true}).defaultNow().notNull(),
},t=>({revisionUnique:uniqueIndex('evaluation_reviews_answer_id_actor_id_revision_key').on(t.answerId,t.actorId,t.revision)}));

export const personalVoices=pgTable('personal_voices',{
 id:uuid('id').defaultRandom().primaryKey(),ownerId:uuid('owner_id').notNull().references(()=>users.id,{onDelete:'restrict'}),centreId:uuid('centre_id').references(()=>centres.id,{onDelete:'restrict'}),name:varchar('name',{length:100}).notNull(),language:varchar('language',{length:2}).notNull(),transcript:text('transcript').notNull(),bytes:privateBytes('bytes').notNull(),sha256:varchar('sha256',{length:64}).notNull(),durationMs:integer('duration_ms').notNull(),consentPolicy:text('consent_policy').notNull(),createdAt:timestamp('created_at').defaultNow().notNull(),retiredAt:timestamp('retired_at'),
});
