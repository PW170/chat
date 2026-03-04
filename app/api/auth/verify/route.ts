import { NextResponse } from 'next/server';

export async function POST(request: Request) {
    try {
        const { code } = await request.json();

        if (!code) {
            return NextResponse.json(
                { error: 'Code is required' },
                { status: 400 }
            );
        }

        const roomCode = process.env.ROOM_CODE;

        if (code === roomCode) {
            const response = NextResponse.json({ success: true });
            response.cookies.set('room_session', 'authenticated', {
                httpOnly: true,
                secure: process.env.NODE_ENV === 'production',
                sameSite: 'strict',
                maxAge: 60 * 60 * 24 * 7, // 7 days
                path: '/',
            });
            return response;
        }

        return NextResponse.json(
            { error: 'Invalid code' },
            { status: 401 }
        );
    } catch {
        return NextResponse.json(
            { error: 'Something went wrong' },
            { status: 500 }
        );
    }
}
