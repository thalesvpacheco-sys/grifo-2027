'use client';

import { usePathname } from 'next/navigation';
import { useEffect } from 'react';
import { track } from '@/lib/analytics';
import { captureAttribution } from '@/lib/attribution';

/**
 * Efeitos globais leves:
 *  - revela blocos marcados com [data-reveal] ao entrar na tela (uma vez);
 *  - rastreia click_cta e click_whatsapp por delegação de eventos (sem depender do texto do botão).
 */
export function ClientEffects() {
  const pathname = usePathname();

  useEffect(() => {
    captureAttribution();
  }, [pathname]);

  useEffect(() => {
    document.documentElement.classList.remove('no-js');
    const els = Array.from(document.querySelectorAll<HTMLElement>('[data-reveal]:not(.is-in)'));
    if (!('IntersectionObserver' in window)) {
      els.forEach((e) => e.classList.add('is-in'));
      return;
    }
    // [data-reveal="mask"] começa com clip-path: inset(0 0 100% 0). O Chrome considera o clip-path do próprio
    // alvo no IntersectionObserver, então o bloco recortado nunca "entra na tela" e nunca é revelado.
    // Para esses, observa o elemento pai (sem recorte) e revela o filho.
    const targetOf = new Map<Element, HTMLElement[]>();
    const io = new IntersectionObserver(
      (entries) => {
        for (const en of entries) {
          if (en.isIntersecting) {
            (targetOf.get(en.target) ?? [en.target as HTMLElement]).forEach((t) => t.classList.add('is-in'));
            io.unobserve(en.target);
          }
        }
      },
      { rootMargin: '0px 0px -12% 0px', threshold: 0.05 },
    );
    els.forEach((e) => {
      const watch = e.dataset.reveal === 'mask' && e.parentElement ? e.parentElement : e;
      targetOf.set(watch, [...(targetOf.get(watch) ?? []), e]);
      io.observe(watch);
    });
    return () => io.disconnect();
  }, [pathname]);

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      const a = (e.target as HTMLElement).closest('a,button') as HTMLElement | null;
      if (!a) return;
      const href = a.getAttribute('href') || '';
      if (href.startsWith('https://wa.me/')) {
        track('click_whatsapp', { page_path: location.pathname, placement: a.dataset.placement || 'inline' });
      } else if (a.dataset.cta) {
        track('click_cta', { cta_id: a.dataset.cta, page_path: location.pathname, destination: href });
      }
    };
    document.addEventListener('click', onClick);
    return () => document.removeEventListener('click', onClick);
  }, []);

  return null;
}
