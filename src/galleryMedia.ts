// Text configuration: gallery assets, not secrets. Only allow safe photo URLs and exact YouTube hosts.
export type GalleryMedia = {
  album: string;
  type: 'photo' | 'video';
  thumbnail: string;
  preview: string;
  source: string;
  titleRo: string;
  titleRu: string;
  youtubeId?: string;
};

export function youtubeIdFromUrl(input: string): string | undefined {
  try {
    const url = new URL(input);
    if (url.protocol !== 'https:' || url.username || url.password || url.port) return;
    let id: string | null = null;
    if (url.hostname === 'youtu.be') id = url.pathname.split('/')[1] || null;
    else if (['youtube.com', 'www.youtube.com', 'm.youtube.com', 'youtube-nocookie.com', 'www.youtube-nocookie.com'].includes(url.hostname)) {
      if (url.pathname === '/watch') id = url.searchParams.get('v');
      else if (/^\/(?:shorts|embed|live)\//.test(url.pathname)) id = url.pathname.split('/')[2] || null;
    }
    return id && /^[\w-]{11}$/.test(id) ? id : undefined;
  } catch { return; }
}

function photoUrl(input: string): string | undefined {
  if (/^\/[a-zA-Z0-9_.\/-]+$/.test(input) && !input.startsWith('//') && !input.split('/').some(p => p === '..' || p === '.')) return input;
  try {
    const url = new URL(input);
    return url.protocol === 'https:' && !url.username && !url.password && !url.port ? url.href : undefined;
  } catch { return; }
}

export function parseGalleryMedia(text: string): GalleryMedia[] {
  return text.split(/\r?\n/).filter(line => line.trim() && !line.trim().startsWith('#')).slice(0, 100).flatMap(line => {
    const [album, type, thumb, preview, source, titleRo, titleRu] = line.split('|').map(x => x.trim());
    if (!album || album.length > 100 || (type !== 'photo' && type !== 'video')) return [];
    const thumbnail = photoUrl(thumb || '');
    const previewUrl = photoUrl(preview || thumb || '');
    const sourceUrl = type === 'photo' ? photoUrl(source || '') : undefined;
    const youtubeId = type === 'video' ? youtubeIdFromUrl(source || '') : undefined;
    if (!thumbnail || !previewUrl || !titleRo || (type === 'photo' ? !sourceUrl : !youtubeId)) return [];
    return [{ album, type, thumbnail, preview: previewUrl, source: type === 'photo' ? sourceUrl! : 'https://www.youtube.com/watch?v=' + youtubeId, titleRo, titleRu: titleRu || titleRo, youtubeId }];
  });
}

// Call once, from an IntersectionObserver when the gallery is near the viewport.
// The client should render thumb/preview using loading="lazy"; no original or player until the user's click.
export async function loadGalleryMedia(signal?: AbortSignal): Promise<GalleryMedia[]> {
  const response = await fetch('/gallery-media.txt', { signal, credentials: 'same-origin', cache: 'no-cache' });
  if (!response.ok) throw new Error('Gallery media configuration unavailable');
  const text = await response.text();
  if (text.length > 100000) throw new Error('Gallery configuration too large');
  return parseGalleryMedia(text);
}
