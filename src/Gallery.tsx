import React, { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Maximize2, Play, X } from 'lucide-react';
import { loadGalleryMedia, type GalleryMedia } from './galleryMedia';
import type { Lang } from './content';

export default function Gallery({ lang }: { lang: Lang }) {
  const section = useRef<HTMLElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const [items, setItems] = useState<GalleryMedia[]>([]);
  const [status, setStatus] = useState<'idle' | 'loaded' | 'error'>('idle');
  const [album, setAlbum] = useState('');
  const [filter, setFilter] = useState<'all' | 'photo' | 'video'>('all');
  const [index, setIndex] = useState(0);
  const [opened, setOpened] = useState<GalleryMedia | null>(null);
  const [playingVideo, setPlayingVideo] = useState<string | null>(null);
  const ru = lang === 'ru';
  const tr = (ro: string, russian: string) => ru ? russian : ro;
  const title = (item: GalleryMedia) => ru ? item.titleRu : item.titleRo;

  useEffect(() => {
    const controller = new AbortController();
    let observer: IntersectionObserver | undefined;
    const start = () => {
      observer?.disconnect();
      loadGalleryMedia(controller.signal).then(data => {
        setItems(data);
        setAlbum(data[0]?.album ?? '');
        setStatus('loaded');
      }).catch(() => { if (!controller.signal.aborted) setStatus('error'); });
    };
    if ('IntersectionObserver' in window && section.current) {
      observer = new IntersectionObserver(entries => {
        if (entries.some(entry => entry.isIntersecting)) start();
      }, { rootMargin: '200px' });
      observer.observe(section.current);
    } else start();
    return () => { controller.abort(); observer?.disconnect(); };
  }, []);

  useEffect(() => {
    if (opened && dialog.current && !dialog.current.open) dialog.current.showModal();
  }, [opened]);

  const albums = [...new Set(items.map(item => item.album))];
  const filtered = items.filter(item => item.album === album && (filter === 'all' || item.type === filter));
  const current = filtered[index];
  const isPlaying = !!current?.youtubeId && current.type === 'video' && playingVideo === current.youtubeId;
  const pageStart = Math.floor(index / 3) * 3;
  function move(delta: number) {
    setPlayingVideo(null);
    if (filtered.length) setIndex(i => (i + delta + filtered.length) % filtered.length);
  }

  return (
    <section ref={section} id="galerie" className="bg-[#F4F4F2] py-5 sm:py-8 border-b border-[#E4E4E0] scroll-mt-24">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 space-y-3">
        <div>
          <div className="text-xs font-extrabold uppercase tracking-widest text-[#EA580C]">{tr('PORTOFOLIU', 'ПОРТФОЛИО')}</div>
          <h2 className="text-2xl sm:text-4xl font-black text-[#1B2028] tracking-tight mt-1">{tr('Lucrările noastre', 'Наши работы')}</h2>
          <p className="text-sm text-[#525866] mt-1">{tr('Galerie foto și video', 'Фото- и видеогалерея')}</p>
        </div>
        {status === 'idle' && <p className="text-sm text-[#525866]">{tr('Galeria se încarcă…', 'Галерея загружается…')}</p>}
        {status === 'error' && <p role="status" className="text-sm text-[#525866]">{tr('Galeria nu este disponibilă momentan.', 'Галерея временно недоступна.')}</p>}
        {status === 'loaded' && <div className="rounded-xl bg-white border border-[#D6D6D0] p-3 sm:p-4 space-y-2 sm:space-y-3">
          {current ? <>
            <div className="relative rounded-lg overflow-hidden bg-[#1B2028]">
              {isPlaying ? (
                <iframe key={current.youtubeId} title={title(current)} src={'https://www.youtube-nocookie.com/embed/' + current.youtubeId + '?autoplay=1&playsinline=1'}
                  allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen referrerPolicy="strict-origin-when-cross-origin" className="block w-full aspect-video" />
              ) : <button type="button" onClick={() => current.type === 'video' && current.youtubeId ? setPlayingVideo(current.youtubeId) : setOpened(current)} className="block w-full cursor-pointer focus-visible:outline-2 focus-visible:outline-white"
                aria-label={current.type === 'video' ? tr('Redă videoclipul', 'Воспроизвести видео') : tr('Mărește fotografia', 'Увеличить фото')}>
                <img src={current.preview} alt={title(current)} loading="lazy" decoding="async" width="1000" height="562" className="w-full aspect-[16/9] object-contain" />
                <span className="absolute top-3 right-3 bg-black/70 text-white rounded-full p-2.5">{current.type === 'video' ? <Play size={24} fill="currentColor"/> : <Maximize2 size={19}/>}</span>
              </button>}
              {!isPlaying && filtered.length > 1 && <>
                <button type="button" onClick={() => move(-1)} aria-label={tr('Anterior', 'Назад')} className="absolute left-3 top-1/2 -translate-y-1/2 rounded-full bg-black/70 text-white p-2"><ChevronLeft size={23}/></button>
                <button type="button" onClick={() => move(1)} aria-label={tr('Următor', 'Далее')} className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full bg-black/70 text-white p-2"><ChevronRight size={23}/></button>
              </>}
            </div>
            <div className="flex items-center justify-between gap-3 text-sm text-[#525866]"><span className="font-bold text-[#1B2028]">{title(current)}</span><span aria-live="polite">{index + 1} / {filtered.length}</span></div>
            {isPlaying && <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
              <div className="flex items-center gap-2">
                {filtered.length > 1 && <button type="button" onClick={() => move(-1)} aria-label={tr('Anterior', 'Назад')} className="rounded-lg border border-[#D6D6D0] p-2"><ChevronLeft size={20}/></button>}
                <button type="button" onClick={() => setPlayingVideo(null)} className="rounded-lg border border-[#D6D6D0] font-bold px-3 py-2">{tr('Oprește video', 'Остановить видео')}</button>
                {filtered.length > 1 && <button type="button" onClick={() => move(1)} aria-label={tr('Următor', 'Далее')} className="rounded-lg border border-[#D6D6D0] p-2"><ChevronRight size={20}/></button>}
              </div>
              <a href={current.source} target="_blank" rel="noopener noreferrer" className="text-[#1B2028] underline">{tr('Deschide pe YouTube', 'Открыть на YouTube')}</a>
            </div>}
            <div className="grid grid-cols-3 gap-2 sm:gap-3">
              {filtered.slice(pageStart, pageStart + 3).map((item, i) => <button type="button" key={pageStart+i} onClick={() => { setPlayingVideo(null); setIndex(pageStart+i); }}
                aria-label={title(item)} aria-current={index === pageStart+i ? 'true' : undefined}
                className={'relative rounded-lg overflow-hidden border-2 ' + (index === pageStart+i ? 'border-[#EA580C]' : 'border-transparent')}>
                <img src={item.thumbnail} alt={title(item)} width="240" height="135" loading="lazy" decoding="async" className="w-full aspect-video object-cover bg-[#F4F4F2]"/>
                {item.type === 'video' && <span className="absolute inset-0 grid place-items-center text-white"><Play size={24} fill="currentColor"/></span>}
              </button>)}
            </div>
          </> : <p className="py-4 text-center text-sm text-[#525866]">{tr('Nu există încă materiale de acest tip în album.', 'В этом альбоме пока нет материалов этого типа.')}</p>}
          <div className="flex flex-col sm:flex-row sm:items-end gap-2 sm:gap-3 justify-between border-t border-[#E4E4E0] pt-3">
            <label className="block text-sm font-bold text-[#1B2028] flex-1">
              {tr('Alege albumul foto-video', 'Выберите фото- и видеоальбом')}
              <select value={album} onChange={e => { setPlayingVideo(null); setAlbum(e.target.value); setIndex(0); setFilter('all'); }}
                className="block mt-1 w-full rounded-lg border border-[#D6D6D0] p-2.5 min-h-11 bg-white text-[#1B2028]">
                {albums.map(name => <option value={name} key={name}>{name}</option>)}
              </select>
            </label>
            <div className="flex gap-2" role="group" aria-label={tr('Filtre media', 'Фильтр медиа')}>
              {(['all', 'photo', 'video'] as const).map(kind => <button key={kind} type="button" aria-pressed={filter === kind}
                onClick={() => { setPlayingVideo(null); setFilter(kind); setIndex(0); }}
                className={'px-3 py-2.5 rounded-lg text-sm font-bold border ' + (filter === kind ? 'bg-[#EA580C] text-white border-[#EA580C]' : 'bg-white text-[#1B2028] border-[#D6D6D0]')}>
                {kind === 'all' ? tr('Toate', 'Все') : kind === 'photo' ? tr('Foto', 'Фото') : tr('Video', 'Видео')}
              </button>)}
            </div>
          </div>
        </div>}
      </div>
      <dialog ref={dialog} onClose={() => setOpened(null)} onClick={e => { if (e.target === dialog.current) dialog.current?.close(); }}
        aria-label={tr('Vizualizare media', 'Просмотр медиа')}
        className="fixed inset-0 m-auto max-w-[95vw] w-[1000px] max-h-[92vh] rounded-xl bg-[#1B2028] p-3 sm:p-4 text-white backdrop:bg-black/80">
        {opened && <>
          <div className="flex justify-between items-center gap-2 mb-3"><span className="text-sm font-bold">{title(opened)}</span><button type="button" autoFocus onClick={() => dialog.current?.close()} aria-label={tr('Închide', 'Закрыть')} className="p-2 rounded-lg bg-white/15"><X size={22}/></button></div>
          <img src={opened.source} alt={title(opened)} className="max-h-[76vh] w-full object-contain"/>
        </>}
      </dialog>
    </section>
  );
}
