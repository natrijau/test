import { useEffect, useState, memo } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import rehypeRaw from 'rehype-raw';
import { mediaUrl } from '../db/queries';

interface Props {
  source: string;
  className?: string;
}

/**
 * Résout les URLs "media/<uuid>" en URLs Blob dynamiquement.
 * Utilisé dans les props src des images, audio, video.
 */
function useResolvedMedia(src: string | undefined): string | undefined {
  const [url, setUrl] = useState<string | undefined>(undefined);
  useEffect(() => {
    let active = true;
    if (!src) { setUrl(undefined); return; }
    if (!src.startsWith('media/')) { setUrl(src); return; }
    const id = src.slice('media/'.length);
    mediaUrl(id).then((u) => { if (active) setUrl(u ?? undefined); });
    return () => { active = false; };
  }, [src]);
  return url;
}

function MediaImg(props: React.ImgHTMLAttributes<HTMLImageElement>) {
  const resolved = useResolvedMedia(props.src);
  return <img {...props} src={resolved} />;
}

function MediaAudio(props: React.AudioHTMLAttributes<HTMLAudioElement>) {
  const resolved = useResolvedMedia(props.src);
  return <audio controls {...props} src={resolved} />;
}

function MediaVideo(props: React.VideoHTMLAttributes<HTMLVideoElement>) {
  const resolved = useResolvedMedia(props.src);
  return <video controls {...props} src={resolved} />;
}

function MarkdownRendererImpl({ source, className }: Props) {
  return (
    <div className={`renderer ${className ?? ''}`}>
      <ReactMarkdown
        remarkPlugins={[remarkGfm, remarkMath]}
        rehypePlugins={[rehypeRaw, rehypeKatex]}
        components={{
          img: MediaImg as any,
          audio: MediaAudio as any,
          video: MediaVideo as any,
        }}
      >
        {source}
      </ReactMarkdown>
    </div>
  );
}

export const MarkdownRenderer = memo(MarkdownRendererImpl);
