import Image from 'next/image'

export function BrandLogo() {
  return (
    <span className="brand-logo">
      <Image src="/logo.png" alt="" width={90} height={90} loading="eager" />
    </span>
  )
}
