import { AuthUser } from "./auth-user"
import { Session } from "@supabase/supabase-js";

export interface AuthResponse {
    user: AuthUser | null;
    session: Session | null;
    perfil: string;
}
