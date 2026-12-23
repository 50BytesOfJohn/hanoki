/** A real Hanoki window. The captures in public/app were taken on macOS with the window effects
 *  on, and keep their own rounded corners, so the shadow follows the alpha. */
export function AppWindow({
  shot,
  alt,
  sizes,
  priority = false,
  className,
  ...rest
}: {
  shot: string;
  alt: string;
  sizes: string;
  priority?: boolean;
  className?: string;
  "data-current"?: boolean;
}) {
  return (
    <img
      {...rest}
      src={`/app/${shot}-1200.webp`}
      srcSet={`/app/${shot}-1200.webp 1200w, /app/${shot}-2400.webp 2400w`}
      sizes={sizes}
      alt={alt}
      width={2400}
      height={1457}
      loading={priority ? "eager" : "lazy"}
      fetchPriority={priority ? "high" : "auto"}
      decoding="async"
      draggable={false}
      className={`app-window ${className ?? ""}`}
    />
  );
}
