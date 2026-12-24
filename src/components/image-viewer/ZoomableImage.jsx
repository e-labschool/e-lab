import MediaStatus from "./MediaStatus.jsx";
import { useEffect } from "react";
import { useProtectedMedia } from "./useProtectedMedia.js";
import { managedMediaRef, mediaRefs } from "../../lib/protectedMediaRefs.js";
import { useImageLightbox } from "./ImageLightbox.jsx";
import { resolveOriginalImageSrc } from "./imageViewerCore.js";

/** Drop-in replacement for <img> on student-facing images. Renders the SAME
 * single <img> element with the SAME className (so floated/wrapped layout is
 * untouched) and, inside an ImageLightboxProvider, adds click/tap + keyboard
 * (Enter/Space) activation, role=button, tabindex, accessible name and a
 * focus ring (see [data-zoomable-image] in index.css). Outside a provider it
 * is a plain <img> -- admin editor surfaces stay inert.
 *
 * Clicks are stopped from bubbling and default-prevented so an image inside
 * a <label> (MCQ option) never selects the option. */
export default function ZoomableImage({ src, alt = "", originalSrc, caption, onClick, onKeyDown, onError, srcSet, showMediaStatus=false, ...rest }) {
  const lightbox = useImageLightbox();
  const view = useProtectedMedia(src);
  useEffect(() => { if (!showMediaStatus && view.managed && view.error) onError?.(); }, [showMediaStatus, view.managed, view.error, onError]);
  if(showMediaStatus&&view.managed&&!view.src)return <MediaStatus view={view} label="image"/>;
  if (!lightbox || !view.src) return <img src={view.src} srcSet={view.managed || mediaRefs(srcSet).length ? undefined : srcSet} alt={alt} onClick={onClick} onKeyDown={onKeyDown} onError={onError} aria-busy={view.loading || undefined} {...rest} />;

  const open = (el) => lightbox.open({ src: view.src, originalSrc: view.managed || managedMediaRef(originalSrc) ? view.src : originalSrc || resolveOriginalImageSrc(view.src), alt, caption, trigger: el });
  return (
    <img
      {...rest}
      src={view.src}
      srcSet={view.managed || mediaRefs(srcSet).length ? undefined : srcSet}
      onError={onError}
      alt={alt}
      role="button"
      tabIndex={0}
      aria-label={alt ? `Enlarge image: ${alt}` : "Enlarge image"}
      data-zoomable-image=""
      onClick={(e) => { e.preventDefault(); e.stopPropagation(); onClick?.(e); open(e.currentTarget); }}
      onKeyDown={(e) => {
        onKeyDown?.(e);
        if (e.key === "Enter" || e.key === " " || e.key === "Spacebar") {
          e.preventDefault(); e.stopPropagation(); open(e.currentTarget);
        }
      }}
    />
  );
}
