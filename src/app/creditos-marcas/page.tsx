import { servicesSeed } from '@/lib/db/seed-data/services';
import { logoForService } from '@/lib/brand-logos';
import { brandLogoSource, isAdditionalLogo } from '@/lib/brand-logo-sources';
import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = {
  title: 'Créditos de logotipos y marcas',
  description: 'Procedencia de los logotipos de servicios mostrados en PulsoVE.',
  robots: { index: false, follow: true },
};

const SOURCES = [
  { name: 'CANTV', url: 'https://commons.wikimedia.org/wiki/File:CANTV_logo.svg', provider: 'Wikimedia Commons' },
  { name: 'Movistar', url: 'https://commons.wikimedia.org/wiki/File:Movistar_2020_logo.svg', provider: 'Wikimedia Commons' },
  { name: 'Digitel', url: 'https://commons.wikimedia.org/wiki/File:Digitel_(2014).svg', provider: 'Wikimedia Commons' },
  { name: 'Movilnet', url: 'https://commons.wikimedia.org/wiki/File:Movilnet-logo_0.png', provider: 'Wikimedia Commons' },
  { name: 'Corpoelec', url: 'https://commons.wikimedia.org/wiki/File:Logo_CORPOELEC_(Venezuela).jpg', provider: 'Wikimedia Commons' },
  { name: 'Banco de Venezuela', url: 'https://commons.wikimedia.org/wiki/File:Bdv2022logo.png', provider: 'Wikimedia Commons' },
  { name: 'Banesco', url: 'https://commons.wikimedia.org/wiki/File:Banesco_Nuevo_Logo.svg', provider: 'Wikimedia Commons', license: 'https://creativecommons.org/licenses/by-sa/3.0/' },
  { name: 'WhatsApp', url: 'https://github.com/simple-icons/simple-icons/blob/develop/icons/whatsapp.svg', provider: 'Simple Icons' },
  { name: 'Instagram', url: 'https://github.com/simple-icons/simple-icons/blob/develop/icons/instagram.svg', provider: 'Simple Icons' },
  { name: "Cloudflare", url: 'https://github.com/simple-icons/simple-icons/blob/develop/icons/cloudflare.svg', provider: 'Simple Icons' },
  { name: "Gmail", url: 'https://github.com/simple-icons/simple-icons/blob/develop/icons/gmail.svg', provider: 'Simple Icons' },
  { name: "Fortnite", url: 'https://github.com/simple-icons/simple-icons/blob/develop/icons/fortnite.svg', provider: 'Simple Icons' },
  { name: "Discord", url: 'https://github.com/simple-icons/simple-icons/blob/develop/icons/discord.svg', provider: 'Simple Icons' },
  { name: "GitHub", url: 'https://github.com/simple-icons/simple-icons/blob/develop/icons/github.svg', provider: 'Simple Icons' },
  { name: "Google Cloud", url: 'https://github.com/simple-icons/simple-icons/blob/develop/icons/googlecloud.svg', provider: 'Simple Icons' },
  { name: "Vercel", url: 'https://github.com/simple-icons/simple-icons/blob/develop/icons/vercel.svg', provider: 'Simple Icons' },
  { name: "Epic Games Store", url: 'https://github.com/simple-icons/simple-icons/blob/develop/icons/epicgames.svg', provider: 'Simple Icons' },
  { name: "Steam", url: 'https://github.com/simple-icons/simple-icons/blob/develop/icons/steam.svg', provider: 'Simple Icons' },
  { name: "Roblox", url: 'https://github.com/simple-icons/simple-icons/blob/develop/icons/roblox.svg', provider: 'Simple Icons' },
  { name: "VALORANT", url: 'https://github.com/simple-icons/simple-icons/blob/develop/icons/valorant.svg', provider: 'Simple Icons' },
  { name: "Google Gemini", url: 'https://github.com/simple-icons/simple-icons/blob/develop/icons/googlegemini.svg', provider: 'Simple Icons' },
  { name: "PayPal", url: 'https://github.com/simple-icons/simple-icons/blob/develop/icons/paypal.svg', provider: 'Simple Icons' },
  { name: "Shopify", url: 'https://github.com/simple-icons/simple-icons/blob/develop/icons/shopify.svg', provider: 'Simple Icons' },
  { name: "Stripe", url: 'https://github.com/simple-icons/simple-icons/blob/develop/icons/stripe.svg', provider: 'Simple Icons' },
  { name: "Reddit", url: 'https://github.com/simple-icons/simple-icons/blob/develop/icons/reddit.svg', provider: 'Simple Icons' },
  { name: "Twitch", url: 'https://github.com/simple-icons/simple-icons/blob/develop/icons/twitch.svg', provider: 'Simple Icons' },
  { name: "Claude", url: 'https://github.com/simple-icons/simple-icons/blob/develop/icons/claude.svg', provider: 'Simple Icons' },
  { name: "Zoom", url: 'https://github.com/simple-icons/simple-icons/blob/develop/icons/zoom.svg', provider: 'Simple Icons' },
  { name: "Google Drive", url: 'https://github.com/simple-icons/simple-icons/blob/develop/icons/googledrive.svg', provider: 'Simple Icons' },
  { name: "Signal", url: 'https://github.com/simple-icons/simple-icons/blob/develop/icons/signal.svg', provider: 'Simple Icons' },
  { name: "WeChat", url: 'https://github.com/simple-icons/simple-icons/blob/develop/icons/wechat.svg', provider: 'Simple Icons' },
  { name: "Bluesky", url: 'https://github.com/simple-icons/simple-icons/blob/develop/icons/bluesky.svg', provider: 'Simple Icons' },
  { name: "Figma", url: 'https://github.com/simple-icons/simple-icons/blob/develop/icons/figma.svg', provider: 'Simple Icons' },
  { name: "Apple Music", url: 'https://github.com/simple-icons/simple-icons/blob/develop/icons/applemusic.svg', provider: 'Simple Icons' },
  { name: "Crunchyroll", url: 'https://github.com/simple-icons/simple-icons/blob/develop/icons/crunchyroll.svg', provider: 'Simple Icons' },
  { name: "Dota 2", url: 'https://github.com/simple-icons/simple-icons/blob/develop/icons/dota2.svg', provider: 'Simple Icons' },
  { name: "Uber", url: 'https://github.com/simple-icons/simple-icons/blob/develop/icons/uber.svg', provider: 'Simple Icons' },
  { name: "Railway", url: 'https://github.com/simple-icons/simple-icons/blob/develop/icons/railway.svg', provider: 'Simple Icons' },
  { name: "Render", url: 'https://github.com/simple-icons/simple-icons/blob/develop/icons/render.svg', provider: 'Simple Icons' },
  { name: "Fastly", url: 'https://github.com/simple-icons/simple-icons/blob/develop/icons/fastly.svg', provider: 'Simple Icons' },
  { name: "MongoDB Atlas", url: 'https://github.com/simple-icons/simple-icons/blob/develop/icons/mongodb.svg', provider: 'Simple Icons' },
  { name: "SoundCloud", url: 'https://github.com/simple-icons/simple-icons/blob/develop/icons/soundcloud.svg', provider: 'Simple Icons' },
  { name: "Deezer", url: 'https://github.com/simple-icons/simple-icons/blob/develop/icons/deezer.svg', provider: 'Simple Icons' },
  { name: "Airbnb", url: 'https://github.com/simple-icons/simple-icons/blob/develop/icons/airbnb.svg', provider: 'Simple Icons' },
  { name: "Wise", url: 'https://github.com/simple-icons/simple-icons/blob/develop/icons/wise.svg', provider: 'Simple Icons' },
  { name: "Etsy", url: 'https://github.com/simple-icons/simple-icons/blob/develop/icons/etsy.svg', provider: 'Simple Icons' },
  { name: "LINE", url: 'https://github.com/simple-icons/simple-icons/blob/develop/icons/line.svg', provider: 'Simple Icons' },
  { name: "Mastodon", url: 'https://github.com/simple-icons/simple-icons/blob/develop/icons/mastodon.svg', provider: 'Simple Icons' },
  { name: "Trello", url: 'https://github.com/simple-icons/simple-icons/blob/develop/icons/trello.svg', provider: 'Simple Icons' },
  { name: "Asana", url: 'https://github.com/simple-icons/simple-icons/blob/develop/icons/asana.svg', provider: 'Simple Icons' },
] as const;

const ADDITIONAL_SOURCES = servicesSeed.filter((service) => isAdditionalLogo(service.slug)).map((service) => {
  const source = brandLogoSource(service.slug, logoForService(service.slug) ?? '');
  return { name: service.name, url: source.url, provider: source.provider, licenseUrl: source.licenseUrl };
});

export default function CreditsPage() {
  return (
    <main className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
      <p className="text-xs font-semibold uppercase tracking-widest text-accent">Transparencia editorial</p>
      <h1 className="mt-2 font-display text-3xl font-semibold">Créditos de marcas y logotipos</h1>
      <p className="mt-4 text-sm text-ink-muted">
        Las imágenes identifican los servicios que reciben reportes en PulsoVE.
        Las marcas son propiedad de sus titulares y no representan patrocinio,
        colaboración, validación de fallas ni respaldo de esos proveedores.
        Los archivos se alojan localmente para no compartir consultas de nuestros
        visitantes con proveedores externos de imágenes.
      </p>
      <ul className="mt-8 divide-y divide-border rounded-xl border border-border bg-surface px-5">
        {[...SOURCES, ...ADDITIONAL_SOURCES].map((item) => (
          <li key={item.name} className="flex flex-wrap items-center justify-between gap-3 py-4">
            <span className="font-medium">{item.name}</span>
            <span className="text-sm">
              <a href={item.url} target="_blank" rel="noopener noreferrer"
                className="text-link underline underline-offset-2 hover:underline">
                Archivo y derechos · {item.provider}
              </a>
              {'licenseUrl' in item && item.licenseUrl && (
                <span className="block text-xs text-ink-muted">
                  <a href={item.licenseUrl} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2">Consultar licencia del recurso</a>
                </span>
              )}
              {'license' in item && (
                <span className="block text-xs text-ink-muted">
                  Obra atribuida a Banesco: conversión de formato a PNG sin redibujar la marca.
                  {' '}
                  <a href={item.license} target="_blank" rel="noopener noreferrer" className="underline">
                    Licencia CC BY-SA 3.0
                  </a>
                </span>
              )}
            </span>
          </li>
        ))}
      </ul>
      <p className="mt-6 text-sm text-ink-muted">
        Los iconos originales y sus variantes pertenecen a sus titulares; la procedencia no implica patrocinio. Si un logo falta o no está verificado, se utiliza un identificador tipográfico.
        Para solicitar una actualización o retirar un archivo, consulta el repositorio del proyecto.
      </p>
      <Link href="/" className="mt-8 inline-block text-sm font-medium text-link underline underline-offset-4">
        Volver al inicio
      </Link>
    </main>
  );
}
