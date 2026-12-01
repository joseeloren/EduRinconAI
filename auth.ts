import NextAuth, { CredentialsSignin } from 'next-auth';
import Credentials from 'next-auth/providers/credentials';
import { db } from '@/db';
import { users } from '@/db/schema';
import bcrypt from 'bcryptjs';
import { eq } from 'drizzle-orm';
import { isApproved, usernameSchema } from '@/lib/auth/registration';
class ApprovalRequired extends CredentialsSignin { code = 'approval_required'; }
const authSystem = NextAuth({
    session: { strategy: 'jwt' },
    pages: { signIn: '/login', signOut: '/signout' },
    providers: [Credentials({
        credentials: { username: { label: 'Usuario', type: 'text' }, password: { label: 'Contraseña', type: 'password' } },
        async authorize(credentials) {
            const username = usernameSchema.safeParse(credentials?.username);
            if (!username.success || typeof credentials?.password !== 'string' || credentials.password.length > 72) return null;
            const user = await db.query.users.findFirst({ where: eq(users.username, username.data) });
            // Always perform a hash comparison, including for unknown usernames.
            const valid = await bcrypt.compare(credentials.password, user?.passwordHash ?? '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy');
            if (!user || !valid) return null;
            if (!isApproved(user)) throw new ApprovalRequired();
            return { id: user.id, email: user.email, name: user.name, role: user.role, sessionVersion:user.sessionVersion };
        },
    })],
    callbacks: {
        async jwt({ token, user }) {
            if (user) token.id = user.id;
            if (token.id) {
                const current = await db.query.users.findFirst({ where: eq(users.id, token.id as string) });
                if (!current || !isApproved(current)) return null;
                if (user) token.sessionVersion = user.sessionVersion ?? 0;
                if ((token.sessionVersion ?? 0) !== (current.sessionVersion ?? 0)) return null;
                token.role = current.role;
                token.mustChangePassword = current.role==='STUDENT' && current.mustChangePassword===true;
                token.centreId = current.centreId;
                token.username = current.username ?? '';
                token.name = current.name;
                token.email = current.email;
            }
            return token;
        },
        async session({ session, token }) {
            session.user.id = token.id as string;
            session.user.centreId = token.centreId as string | null;
            session.user.username = token.username as string;
            session.user.role = token.role as 'ADMIN' | 'TEACHER' | 'STUDENT';
            session.user.mustChangePassword = token.mustChangePassword===true;
            return session;
        },
    },
});
export const {handlers,signIn,signOut}=authSystem;
// Only the password page/API and home redirect may use this restricted session.
export async function passwordChangeSession(){return authSystem.auth();}
// Every application page/API rechecks this database-backed flag, including old JWTs.
export async function auth(){
 const session=await passwordChangeSession();
 return session?.user.mustChangePassword?null:session;
}
