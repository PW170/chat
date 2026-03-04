import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

export function middleware(request: NextRequest) {
    const session = request.cookies.get('room_session');

    // Protect /chat and /name routes
    if (
        (request.nextUrl.pathname.startsWith('/chat') ||
            request.nextUrl.pathname.startsWith('/name')) &&
        !session
    ) {
        return NextResponse.redirect(new URL('/', request.url));
    }

    // If user is authenticated and visits /, redirect to /name or /chat
    if (request.nextUrl.pathname === '/' && session) {
        return NextResponse.redirect(new URL('/name', request.url));
    }

    return NextResponse.next();
}

export const config = {
    matcher: ['/', '/chat/:path*', '/name/:path*'],
};
