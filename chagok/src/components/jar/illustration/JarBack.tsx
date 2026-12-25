// 유리병 뒷면 레이어 (Paper Cut WebP). 선로딩으로 깜빡임 완화.
export default function JarBack() {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src="/paper-cut/jar/back.webp"
      alt=""
      draggable={false}
      loading="eager"
      decoding="async"
      // @ts-expect-error fetchPriority는 최신 브라우저 지원 속성
      fetchpriority="high"
      className="absolute inset-0 w-full h-full object-contain select-none"
    />
  )
}
