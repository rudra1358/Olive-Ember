import Image, { type ImageProps } from "next/image";

const OPTIMISED_HOSTS = ["images.unsplash.com"];

/**
 * next/image for photos whose URL the owner may have pasted at /admin.
 * Known hosts and local files go through image optimisation; any other https host
 * is shown as-is so a new link never breaks the page.
 */
export function Photo(props: ImageProps & { src: string }) {
  let optimisable = props.src.startsWith("/");
  if (!optimisable) {
    try {
      optimisable = OPTIMISED_HOSTS.includes(new URL(props.src).hostname);
    } catch {
      optimisable = false;
    }
  }
  return <Image {...props} unoptimized={props.unoptimized || !optimisable} alt={props.alt} />;
}
