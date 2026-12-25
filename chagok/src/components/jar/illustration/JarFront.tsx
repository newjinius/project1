// 유리병 앞면(유리 테두리·반사광) 레이어. 장식용이라 pointer-events: none.
export default function JarFront() {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src="/paper-cut/jar/front.webp"
      alt=""
      draggable={false}
      loading="eager"
      decoding="async"
      // @ts-expect-error fetchPriority는 최신 브라우저 지원 속성
      fetchpriority="high"
      className="absolute inset-0 w-full h-full object-contain select-none pointer-events-none"
    />
  )
}
