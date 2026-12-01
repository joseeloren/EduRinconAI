/**
 * Defines the available user roles in the system.
 */
export type UserRole = 'ADMIN' | 'TEACHER' | 'STUDENT';

/**
 * Checks if a user role has permission to create new assistants.
 * @param role The role of the user.
 * @returns true if the user is a TEACHER or ADMIN.
 */
export const canCreateAssistant = (role: UserRole): boolean => {
    return role === 'TEACHER' || role === 'ADMIN';
};

/**
 * Checks if a user role has permission to upload documents to the knowledge base.
 * @param role The role of the user.
 * @returns true if the user is a TEACHER or ADMIN.
 */
export const canUploadDocuments = (role: UserRole): boolean => {
    return role === 'TEACHER' || role === 'ADMIN';
};

/**
 * Checks if a user role has permission to manage platform users.
 * @param role The role of the user.
 * @returns true if the user is an ADMIN.
 */
export const canManageUsers = (role: UserRole): boolean => {
    return role === 'ADMIN';
};

/**
 * Determines if a user can access a specific assistant.
 * - ADMINs have access to all assistants.
 * - TEACHERs have access only to their own created assistants.
 * - STUDENTs have access if the assistant is public or explicitly granted to them.
 * 
 * @param userRole The role of the user attempting access.
 * @param userId The ID of the user attempting access.
 * @param assistantCreatorId The ID of the user who created the assistant.
 * @param hasExplicitAccess Whether the student has been explicitly granted access.
 * @param isPublic Whether the assistant is marked as public.
 * @returns true if the user is authorized to access the assistant.
 */
export const canAccessAssistant = (
    userRole: UserRole,
    userId: string,
    assistantCreatorId: string,
    hasExplicitAccess: boolean,
    isPublic: boolean
): boolean => {
    // Admins can access everything
    if (userRole === 'ADMIN') return true;

    // Teachers can access their own assistants
    if (userRole === 'TEACHER' && userId === assistantCreatorId) return true;

    // Students can access public assistants or those explicitly granted
    if (userRole === 'STUDENT' && (isPublic || hasExplicitAccess)) return true;

    return false;
};

/**
 * Checks if a user role has permission to view analytics and metrics.
 * @param role The role of the user.
 * @returns true if the user is a TEACHER or ADMIN.
 */
export const canViewAnalytics = (role: UserRole): boolean => {
    return role === 'TEACHER' || role === 'ADMIN';
};

/**
 * Determines if a user can edit an existing assistant.
 * - ADMINs can edit any assistant.
 * - TEACHERs can only edit assistants they created.
 * - STUDENTs cannot edit assistants.
 * 
 * @param userRole The role of the user attempting to edit.
 * @param userId The ID of the user attempting to edit.
 * @param assistantCreatorId The ID of the user who created the assistant.
 * @returns true if the user is authorized to edit the assistant.
 */
export const canEditAssistant = (
    userRole: UserRole,
    userId: string,
    assistantCreatorId: string
): boolean => {
    if (userRole === 'ADMIN') return true;
    return userRole === 'TEACHER' && userId === assistantCreatorId;
};
