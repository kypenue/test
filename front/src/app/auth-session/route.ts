import { NextRequest, NextResponse } from "next/server";
import {
    AUTH_COOKIE_MAX_AGE_SECONDS,
    AUTH_COOKIE_NAME,
} from "@/shared/constants/auth";

export const dynamic = "force-dynamic";

const getBaseCookieOptions = (request: NextRequest) => {
    const forwardedProto = request.headers.get("x-forwarded-proto");
    const isHttps = forwardedProto
        ? forwardedProto.split(",")[0].trim() === "https"
        : request.nextUrl.protocol === "https:";

    return {
        httpOnly: true,
        sameSite: "lax" as const,
        secure: isHttps,
        path: "/",
    };
};

/** Сохраняет токен из localStorage в httpOnly-cookie для серверных проверок. */
export async function POST(request: NextRequest) {
    const body = await request.json().catch(() => null);
    const token = typeof body?.token === "string" ? body.token.trim() : "";

    if (!token) {
        return NextResponse.json(
            { detail: "Не передан токен авторизации" },
            { status: 400 },
        );
    }

    const response = NextResponse.json({ ok: true });
    response.cookies.set({
        ...getBaseCookieOptions(request),
        name: AUTH_COOKIE_NAME,
        value: token,
        maxAge: AUTH_COOKIE_MAX_AGE_SECONDS,
    });
    return response;
}

/** Удаляет cookie-сессию при выходе и протухшем токене. */
export async function DELETE(request: NextRequest) {
    const response = NextResponse.json({ ok: true });
    response.cookies.set({
        ...getBaseCookieOptions(request),
        name: AUTH_COOKIE_NAME,
        value: "",
        maxAge: 0,
    });
    return response;
}
