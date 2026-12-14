import db from "./db";
import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { schema } from "./schema";
import { authConfig } from "./auth.config";

export const { handlers, signIn, signOut, auth } = NextAuth({
  ...authConfig,
  providers: [
    Credentials({
      credentials: {
        email: {},
        password: {},
      },
      authorize: async credentials => {
        const validatedCredentials = schema.parse(credentials);

        const user = await db.users.findFirst({
          where: {
            email: validatedCredentials.email,
          },
        });

        if (!user || user.password !== validatedCredentials.password) {
          throw new Error("Invalid credentials.");
        }

        // Check if user account is active
        if (!user.isActive) {
          throw new Error("Account has been deactivated. Please contact your administrator.");
        }

        // User object from Prisma query
        return {
          id: user.id,
          email: user.email,
          name: user.name,
          role: user.role,
        };
      },
    }),
  ],
});
