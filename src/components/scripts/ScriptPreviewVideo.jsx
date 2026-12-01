export function publicMediaUrl(path) {
  if (!path) return ''
  if (path.startsWith('http')) return path
  return `${import.meta.env.BASE_URL}${path.replace(/^\//, '')}`
}

export default function ScriptPreviewVideo({ video, className = 'CC__home-featured__card-thumb', title }) {
  const poster = publicMediaUrl(video?.poster)
  const mp4 = publicMediaUrl(video?.mp4)
  const webm = publicMediaUrl(video?.webm)

  if (mp4 || webm) {
    return (
      <video
        className={className}
        poster={poster || undefined}
        autoPlay
        muted
        loop
        playsInline
        preload="metadata"
        aria-label={title ? `${title} preview` : 'Script preview'}
      >
        {webm ? <source src={webm} type="video/webm" /> : null}
        {mp4 ? <source src={mp4} type="video/mp4" /> : null}
      </video>
    )
  }

  if (poster) {
    return <img className={className} src={poster} alt="" />
  }

  return <span className={`${className} CC__home-featured__card-thumb--placeholder`} />
}
