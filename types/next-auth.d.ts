import 'next-auth';

declare module 'next-auth' {
    interface Session {
        user: {
            mustChangePassword?: boolean;
            id: string;
            email: string;
            username?: string;
            centreId?: string | null;
            name: string;
            role: 'ADMIN' | 'TEACHER' | 'STUDENT';
        };
    }

    interface User {
        sessionVersion?: number;
        id: string;
        email: string;
        name: string;
        role: 'ADMIN' | 'TEACHER' | 'STUDENT';
    }
}

declare module 'next-auth/jwt' {
    interface JWT {
        id: string;
        role: 'ADMIN' | 'TEACHER' | 'STUDENT';
    }
}
