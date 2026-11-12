import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { AUTH_COOKIE_NAME } from "@/shared/constants/auth";

/**
 * Настройки турнира — служебный раздел, он должен отдавать настоящий 404.
 * Но до первого запроса сервер не знает о токене: он живёт в localStorage,
 * а cookie появляется только после выполнения клиентского кода.
 *
 * Поэтому запрос без cookie уводим на короткую проверку: она либо перенесёт
 * токен в cookie и вернёт пользователя на ту же страницу (релиз незаметен
 * для активных сессий), либо отправит на настоящий 404.
 *
 * Создание турнира доступно только авторизованным. Для него проверка та же,
 * но при отсутствии сессии пользователь попадает на форму входа с возвратом
 * на /tournaments/create после авторизации.
 */
export const config = {
    matcher: [
        "/tournaments/create",
        "/tournaments/:tournamentId/settings/:path*",
    ],
};

export const middleware = (request: NextRequest) => {
    if (request.cookies.has(AUTH_COOKIE_NAME)) {
        return NextResponse.next();
    }

    const isCreationPage = request.nextUrl.pathname === "/tournaments/create";

    const url = request.nextUrl.clone();
    url.pathname = "/session-check";
    url.search = "";
    url.searchParams.set(
        "next",
        `${request.nextUrl.pathname}${request.nextUrl.search}`,
    );
    if (isCreationPage) {
        url.searchParams.set("unauth", "auth");
    }

    return NextResponse.redirect(url);
};
