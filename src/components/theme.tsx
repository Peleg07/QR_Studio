'use client';
import { ThemeProvider } from 'next-themes';

export function AppTheme({children}:{children:React.ReactNode}) { return <ThemeProvider attribute="class" defaultTheme="system" enableSystem>{children}</ThemeProvider>; }
