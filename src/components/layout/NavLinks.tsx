'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

/** Enlaces principales con la página activa marcada (aria-current), sin colores por enlace. */
export function NavLinks({ links }: { links: { href: string; label: string }[] }) {
  const pathname = usePathname() ?? '/';
  return (
    <>
      {links.map((link) => {
        const active = pathname === link.href || pathname.startsWith(link.href + '/');
        return (
          <Link
            key={link.href}
            href={link.href}
            aria-current={active ? 'page' : undefined}
            className="pulsove-nav-link flex shrink-0 items-center text-[13px] font-semibold transition-colors sm:text-sm"
          >
            {link.label}
          </Link>
        );
      })}
    </>
  );
}
