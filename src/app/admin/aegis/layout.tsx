import type { Metadata } from 'next';
import AegisShell from './_components/Shell';

export const metadata: Metadata = {
  title: 'AEGIS 安全中心',
};

export default function AegisLayout({ children }: { children: React.ReactNode }) {
  return <AegisShell>{children}</AegisShell>;
}
