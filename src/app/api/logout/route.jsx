import { deleteToken, getRefreshToken, TOKEN_NAME, TOKEN_REFRESH_NAME } from "@/app/lib/auth";
import { NextResponse } from "next/server";

const BACKEND_URL = (process.env.BACKEND_URL || "http://127.0.0.1:8000/api").replace(/\/+$/, "")

export async function POST(){
        // Ends the session on the server too; signing out here must work even if that fails.
        const refresh = await getRefreshToken();
        if (refresh) {
            await fetch(`${BACKEND_URL}/auth/logout/`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ refresh }),
                signal: AbortSignal.timeout(3000),
            }).catch(() => {});
        }
        await deleteToken();

        const response = NextResponse.json({}, { status: 200 });
        response.cookies.set(TOKEN_NAME, "", {
            httpOnly: true,
            sameSite: "strict",
            maxAge: 0,
            path: "/",
        });
        response.cookies.set(TOKEN_REFRESH_NAME, "", {
            httpOnly: true,
            sameSite: "strict",
            maxAge: 0,
            path: "/",
        });
        response.cookies.set("user-type", "", {
            httpOnly: false,
            sameSite: "strict",
            maxAge: 0,
            path: "/",
        });
        response.cookies.set("is-admin", "", {
            httpOnly: false,
            sameSite: "strict",
            maxAge: 0,
            path: "/",
        });

        return response;
}